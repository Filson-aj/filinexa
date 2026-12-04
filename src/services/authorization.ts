import type { OrgRole, PlatformRole } from "@prisma/client";

export type OrganizationPermission = "organization:read" | "members:read" | "organization:manage" | "members:manage";
const grants: Record<OrgRole, readonly OrganizationPermission[]> = {
  OWNER: ["organization:read", "members:read", "organization:manage", "members:manage"],
  ADMIN: ["organization:read", "members:read", "organization:manage", "members:manage"],
  HR_MANAGER: ["organization:read", "members:read", "members:manage"],
  PAYROLL_OFFICER: ["organization:read", "members:read"],
  FINANCE_OFFICER: ["organization:read", "members:read"],
  APPROVER: ["organization:read", "members:read"],
  AUDITOR: ["organization:read", "members:read"],
  EMPLOYEE: ["organization:read"],
};

export function canAccessOrganization(input: {
  requestedOrganizationId: string;
  membership?: { organizationId: string; role: OrgRole; status: string } | null;
  permission: OrganizationPermission;
  platformRole?: PlatformRole | null;
}) {
  // Platform roles do not imply tenant access. A separately audited break-glass path
  // must be designed before platform staff may access tenant records.
  if (!input.membership || input.membership.status !== "ACTIVE") return false;
  if (input.membership.organizationId !== input.requestedOrganizationId) return false;
  return grants[input.membership.role].includes(input.permission);
}
