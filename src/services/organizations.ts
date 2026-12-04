import { db } from "@/lib/db";
import { canAccessOrganization, type OrganizationPermission } from "@/services/authorization";
import { randomBytes } from "node:crypto";
import type { organizationCreateSchema, organizationUpdateSchema } from "@/lib/validation/workforce";
import type { z } from "zod";

export class ServiceError extends Error {
  constructor(public readonly code: string, message: string, public readonly status = 403) { super(message); }
}

export async function requireOrganizationPermission(input: {
  userId: string;
  organizationId: string;
  permission: OrganizationPermission;
}) {
  const membership = await db.membership.findUnique({
    where: { userId_organizationId: { userId: input.userId, organizationId: input.organizationId } },
    select: { organizationId: true, role: true, status: true, organization: { select: { status: true } } },
  });
  if (!membership) throw new ServiceError("FORBIDDEN", "You do not have access to this organization.", 403);
  if (!canAccessOrganization({
    requestedOrganizationId: input.organizationId,
    membership: { ...membership, organizationStatus: membership.organization.status },
    permission: input.permission,
  })) throw new ServiceError("FORBIDDEN", "You do not have access to this organization.");
  return membership;
}

export async function listUserOrganizations(userId: string) {
  const rows = await db.membership.findMany({
    where: { userId, status: "ACTIVE", organization: { status: "ACTIVE" } },
    select: { role: true, organization: { select: { id: true, name: true, displayName: true, slug: true, country: true, currency: true, timeZone: true } } },
    orderBy: { organization: { name: "asc" } },
  });
  return rows.map(({ role, organization }) => ({ ...organization, role }));
}

type OrganizationCreate = z.infer<typeof organizationCreateSchema>;
type OrganizationUpdate = z.infer<typeof organizationUpdateSchema>;
function makeSlug(name: string) {
  const base = name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "organization";
  return `${base}-${randomBytes(3).toString("hex")}`;
}

export async function createOrganization(input: { userId: string; data: OrganizationCreate }) {
  const slug = input.data.slug ?? makeSlug(input.data.name);
  return db.$transaction(async (tx) => {
    const organization = await tx.organization.create({ data: { ...input.data, slug } });
    await tx.membership.create({
      data: { userId: input.userId, organizationId: organization.id, role: "OWNER", status: "ACTIVE", joinedAt: new Date() },
    });
    return { ...organization, role: "OWNER" as const };
  });
}

export async function getOrganization(input: { userId: string; organizationId: string }) {
  await requireOrganizationPermission({ ...input, permission: "organization:read" });
  const organization = await db.organization.findFirst({ where: { id: input.organizationId, status: "ACTIVE" } });
  if (!organization) throw new ServiceError("NOT_FOUND", "Organization not found.", 404);
  return organization;
}

export async function updateOrganization(input: { userId: string; organizationId: string; data: OrganizationUpdate }) {
  await requireOrganizationPermission({ ...input, permission: "organization:manage" });
  const organization = await db.organization.updateMany({
    where: { id: input.organizationId, status: "ACTIVE" },
    data: input.data,
  });
  if (organization.count !== 1) throw new ServiceError("NOT_FOUND", "Organization not found.", 404);
  return db.organization.findUniqueOrThrow({ where: { id: input.organizationId } });
}

export async function listOrganizationMembers(input: { userId: string; organizationId: string }) {
  await requireOrganizationPermission({ ...input, permission: "members:read" });
  return db.membership.findMany({
    where: { organizationId: input.organizationId, status: "ACTIVE" },
    select: { id: true, role: true, status: true, joinedAt: true, user: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: "asc" },
  });
}
