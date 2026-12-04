import type { OrgRole, PlatformRole } from "@prisma/client";

export type OrganizationPermission =
  | "organization:read" | "organization:manage"
  | "members:read" | "members:manage"
  | "employees:read" | "employees:manage"
  | "structure:read" | "structure:manage";
const grants: Record<OrgRole, readonly OrganizationPermission[]> = {
  OWNER: ["organization:read", "organization:manage", "members:read", "members:manage", "employees:read", "employees:manage", "structure:read", "structure:manage"],
  ADMIN: ["organization:read", "organization:manage", "members:read", "members:manage", "employees:read", "employees:manage", "structure:read", "structure:manage"],
  HR_MANAGER: ["organization:read", "members:read", "members:manage", "employees:read", "employees:manage", "structure:read", "structure:manage"],
  PAYROLL_OFFICER: ["organization:read", "members:read", "employees:read", "structure:read"],
  FINANCE_OFFICER: ["organization:read", "members:read", "employees:read"],
  APPROVER: ["organization:read"],
  AUDITOR: ["organization:read", "members:read", "employees:read", "structure:read"],
  EMPLOYEE: ["organization:read"],
};

export function canAccessOrganization(input: {
  requestedOrganizationId: string;
  membership?: { organizationId: string; role: OrgRole; status: string; organizationStatus?: string } | null;
  permission: OrganizationPermission;
  platformRole?: PlatformRole | null;
}) {
  // Platform roles do not imply tenant access. A separately audited break-glass path
  // must be designed before platform staff may access tenant records.
  if (!input.membership || input.membership.status !== "ACTIVE") return false;
  if (input.membership.organizationStatus && input.membership.organizationStatus !== "ACTIVE") return false;
  if (input.membership.organizationId !== input.requestedOrganizationId) return false;
  return grants[input.membership.role].includes(input.permission);
}
