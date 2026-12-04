import type { OrgRole, PlatformRole } from "@prisma/client";

export type OrganizationPermission =
  | "organization:read" | "organization:manage"
  | "members:read" | "members:manage"
  | "employees:read" | "employees:manage"
  | "structure:read" | "structure:manage"
  | "payroll:read" | "payroll:settings:manage" | "payroll:components:manage"
  | "payroll:compensation:read" | "payroll:compensation:manage" | "payroll:periods:manage"
  | "payroll:runs:prepare" | "payroll:runs:review" | "payroll:runs:approve" | "payroll:audit:read";
const allPayroll: readonly OrganizationPermission[] = ["payroll:read", "payroll:settings:manage", "payroll:components:manage", "payroll:compensation:read", "payroll:compensation:manage", "payroll:periods:manage", "payroll:runs:prepare", "payroll:runs:review", "payroll:runs:approve", "payroll:audit:read"];
const grants: Record<OrgRole, readonly OrganizationPermission[]> = {
  OWNER: ["organization:read", "organization:manage", "members:read", "members:manage", "employees:read", "employees:manage", "structure:read", "structure:manage", ...allPayroll],
  ADMIN: ["organization:read", "organization:manage", "members:read", "members:manage", "employees:read", "employees:manage", "structure:read", "structure:manage", ...allPayroll],
  HR_MANAGER: ["organization:read", "members:read", "members:manage", "employees:read", "employees:manage", "structure:read", "structure:manage", "payroll:compensation:read", "payroll:compensation:manage"],
  PAYROLL_OFFICER: ["organization:read", "members:read", "employees:read", "structure:read", "payroll:read", "payroll:settings:manage", "payroll:components:manage", "payroll:compensation:read", "payroll:compensation:manage", "payroll:periods:manage", "payroll:runs:prepare", "payroll:runs:review", "payroll:audit:read"],
  FINANCE_OFFICER: ["organization:read", "members:read", "employees:read", "payroll:read", "payroll:audit:read"],
  APPROVER: ["organization:read", "payroll:read", "payroll:runs:review", "payroll:runs:approve", "payroll:audit:read"],
  AUDITOR: ["organization:read", "members:read", "employees:read", "structure:read", "payroll:read", "payroll:audit:read"],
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
