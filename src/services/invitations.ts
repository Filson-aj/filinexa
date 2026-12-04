import { createHash, randomBytes } from "node:crypto";
import type { OrgRole } from "@prisma/client";
import { db } from "@/lib/db";
import { requireOrganizationPermission, ServiceError } from "@/services/organizations";

const DAY = 24 * 60 * 60 * 1000;
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

function canAssign(actorRole: OrgRole, requestedRole: OrgRole) {
  if (requestedRole === "OWNER") return false;
  if (actorRole === "OWNER") return true;
  if (actorRole === "ADMIN") return requestedRole !== "ADMIN";
  if (actorRole === "HR_MANAGER") return ["PAYROLL_OFFICER", "FINANCE_OFFICER", "APPROVER", "AUDITOR", "EMPLOYEE"].includes(requestedRole);
  return false;
}
function canManageTarget(actorRole: OrgRole, targetRole: OrgRole) {
  if (targetRole === "OWNER") return false;
  if (actorRole === "OWNER") return true;
  if (actorRole === "ADMIN") return targetRole !== "ADMIN";
  if (actorRole === "HR_MANAGER") return ["PAYROLL_OFFICER", "FINANCE_OFFICER", "APPROVER", "AUDITOR", "EMPLOYEE"].includes(targetRole);
  return false;
}

export async function createInvitation(input: { userId: string; organizationId: string; email: string; role: OrgRole }) {
  if (process.env.NODE_ENV !== "development") {
    throw new ServiceError("INVITATION_DELIVERY_UNAVAILABLE", "Invitation delivery is not configured.", 503);
  }
  const membership = await requireOrganizationPermission({ ...input, permission: "members:manage" });
  if (!canAssign(membership.role, input.role)) throw new ServiceError("FORBIDDEN", "You cannot assign this organization role.", 403);
  const email = input.email.trim().toLowerCase();
  const expiresAt = new Date(Date.now() + 7 * DAY);
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);

  const invitation = await db.$transaction(async (tx) => {
    const invitedUser = await tx.user.findUnique({ where: { email }, select: { id: true } });
    if (invitedUser) {
      const current = await tx.membership.findUnique({ where: { userId_organizationId: { userId: invitedUser.id, organizationId: input.organizationId } } });
      if (current?.status === "ACTIVE" || current?.status === "SUSPENDED") throw new ServiceError("MEMBERSHIP_EXISTS", "This person already has an organization membership.", 409);
    }
    const existing = await tx.invitation.findUnique({ where: { organizationId_email: { organizationId: input.organizationId, email } } });
    if (existing?.status === "PENDING" && existing.expiresAt > new Date()) throw new ServiceError("INVITATION_EXISTS", "A pending invitation already exists for this email.", 409);
    if (existing) {
      return tx.invitation.update({ where: { id: existing.id }, data: {
        role: input.role, tokenHash, status: "PENDING", expiresAt, invitedById: input.userId,
        acceptedById: null, acceptedAt: null, revokedAt: null,
      }, select: { id: true, email: true, role: true, status: true, expiresAt: true, createdAt: true } });
    }
    return tx.invitation.create({
      data: { organizationId: input.organizationId, email, role: input.role, tokenHash, expiresAt, invitedById: input.userId },
      select: { id: true, email: true, role: true, status: true, expiresAt: true, createdAt: true },
    });
  });
  // The raw token is returned once only in development, never logged or stored.
  return { invitation, acceptanceToken: token };
}

export async function listInvitations(input: { userId: string; organizationId: string }) {
  await requireOrganizationPermission({ ...input, permission: "members:manage" });
  await db.invitation.updateMany({ where: { organizationId: input.organizationId, status: "PENDING", expiresAt: { lte: new Date() } }, data: { status: "EXPIRED" } });
  const rows = await db.invitation.findMany({
    where: { organizationId: input.organizationId, status: "PENDING" },
    select: { id: true, email: true, role: true, status: true, expiresAt: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((row) => row.expiresAt <= new Date() ? { ...row, status: "EXPIRED" as const } : row);
}

export async function revokeInvitation(input: { userId: string; organizationId: string; invitationId: string }) {
  await requireOrganizationPermission({ ...input, permission: "members:manage" });
  const updated = await db.invitation.updateMany({
    where: { id: input.invitationId, organizationId: input.organizationId, status: "PENDING", expiresAt: { gt: new Date() } },
    data: { status: "REVOKED", revokedAt: new Date() },
  });
  if (updated.count !== 1) throw new ServiceError("NOT_FOUND", "Invitation not found.", 404);
  return { id: input.invitationId, status: "REVOKED" as const };
}

export async function acceptInvitation(input: { userId: string; email: string; token: string }) {
  const tokenHash = hashToken(input.token);
  const now = new Date();
  const candidate = await db.invitation.findUnique({ where: { tokenHash } });
  if (candidate?.status === "PENDING" && candidate.expiresAt <= now) {
    await db.invitation.updateMany({ where: { id: candidate.id, status: "PENDING", expiresAt: { lte: now } }, data: { status: "EXPIRED" } });
    throw new ServiceError("INVITATION_INVALID", "This invitation is invalid or expired.", 400);
  }
  return db.$transaction(async (tx) => {
    const invitation = await tx.invitation.findUnique({ where: { tokenHash } });
    const email = input.email.trim().toLowerCase();
    if (!invitation || invitation.status !== "PENDING" || invitation.expiresAt <= now || invitation.email !== email) {
      throw new ServiceError("INVITATION_INVALID", "This invitation is invalid or expired.", 400);
    }
    const changed = await tx.invitation.updateMany({
      where: { id: invitation.id, tokenHash, email, status: "PENDING", expiresAt: { gt: now } },
      data: { status: "ACCEPTED", acceptedById: input.userId, acceptedAt: now },
    });
    if (changed.count !== 1) throw new ServiceError("INVITATION_INVALID", "This invitation is invalid or expired.", 400);
    const existing = await tx.membership.findUnique({ where: { userId_organizationId: { userId: input.userId, organizationId: invitation.organizationId } } });
    if (existing && existing.status !== "LEFT") throw new ServiceError("MEMBERSHIP_EXISTS", "This account already has an organization membership.", 409);
    if (existing) {
      await tx.membership.update({ where: { id: existing.id, organizationId: invitation.organizationId }, data: { role: invitation.role, status: "ACTIVE", joinedAt: now } });
    } else {
      await tx.membership.create({ data: { userId: input.userId, organizationId: invitation.organizationId, role: invitation.role, status: "ACTIVE", joinedAt: now } });
    }
    return { organizationId: invitation.organizationId, role: invitation.role };
  });
}

export async function listMembers(input: { userId: string; organizationId: string; page: number; pageSize: number; search?: string }) {
  await requireOrganizationPermission({ ...input, permission: "members:read" });
  const where = {
    organizationId: input.organizationId, status: "ACTIVE" as const,
    ...(input.search ? { user: { OR: [
      { name: { contains: input.search, mode: "insensitive" as const } },
      { email: { contains: input.search, mode: "insensitive" as const } },
    ] } } : {}),
  };
  const [items, total] = await Promise.all([
    db.membership.findMany({ where, select: { id: true, role: true, status: true, joinedAt: true, user: { select: { id: true, name: true, email: true } } }, orderBy: { createdAt: "asc" }, skip: (input.page - 1) * input.pageSize, take: input.pageSize }),
    db.membership.count({ where }),
  ]);
  return { items, page: input.page, pageSize: input.pageSize, total };
}

export async function updateMemberRole(input: { userId: string; organizationId: string; membershipId: string; role: OrgRole }) {
  const actor = await requireOrganizationPermission({ ...input, permission: "members:manage" });
  if (!canAssign(actor.role, input.role)) throw new ServiceError("FORBIDDEN", "You cannot assign this organization role.", 403);
  const target = await db.membership.findFirst({ where: { id: input.membershipId, organizationId: input.organizationId, status: "ACTIVE" } });
  if (!target) throw new ServiceError("NOT_FOUND", "Member not found.", 404);
  if (target.userId === input.userId || !canManageTarget(actor.role, target.role)) throw new ServiceError("FORBIDDEN", "This membership cannot be changed by this operation.", 403);
  return db.membership.update({ where: { id: target.id, organizationId: input.organizationId }, data: { role: input.role }, select: { id: true, role: true, status: true } });
}

export async function removeMember(input: { userId: string; organizationId: string; membershipId: string }) {
  const actor = await requireOrganizationPermission({ ...input, permission: "members:manage" });
  const target = await db.membership.findFirst({ where: { id: input.membershipId, organizationId: input.organizationId, status: "ACTIVE" } });
  if (!target) throw new ServiceError("NOT_FOUND", "Member not found.", 404);
  if (!canManageTarget(actor.role, target.role)) throw new ServiceError("FORBIDDEN", "You cannot remove this member.", 403);
  if (target.userId === input.userId) throw new ServiceError("FORBIDDEN", "Use a dedicated leave-organization flow to remove your own membership.", 403);
  await db.membership.update({ where: { id: target.id, organizationId: input.organizationId }, data: { status: "LEFT" } });
  return { id: target.id, status: "LEFT" as const };
}
