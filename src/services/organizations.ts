import { db } from "@/lib/db";
import { canAccessOrganization, type OrganizationPermission } from "@/services/authorization";

export class ServiceError extends Error {
  constructor(public readonly code: "UNAUTHORIZED" | "FORBIDDEN" | "NOT_FOUND", message: string) { super(message); }
}

export async function requireOrganizationPermission(input: {
  userId: string;
  organizationId: string;
  permission: OrganizationPermission;
}) {
  const membership = await db.membership.findUnique({
    where: { userId_organizationId: { userId: input.userId, organizationId: input.organizationId } },
    select: { organizationId: true, role: true, status: true },
  });
  if (!canAccessOrganization({
    requestedOrganizationId: input.organizationId,
    membership,
    permission: input.permission,
  })) throw new ServiceError("FORBIDDEN", "You do not have access to this organization.");
  return membership;
}

export async function listOrganizationMembers(input: { userId: string; organizationId: string }) {
  await requireOrganizationPermission({ ...input, permission: "members:read" });
  return db.membership.findMany({
    where: { organizationId: input.organizationId, status: "ACTIVE" },
    select: { id: true, role: true, status: true, joinedAt: true, user: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: "asc" },
  });
}
