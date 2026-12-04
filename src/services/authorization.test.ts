import { describe, expect, it } from "vitest";
import { canAccessOrganization } from "@/services/authorization";
import { createOrganizationSchema } from "@/lib/validation/organization";
import { employeeCreateSchema, organizationCreateSchema, invitationCreateSchema } from "@/lib/validation/workforce";

const activeAdmin = { organizationId: "org-a", role: "ADMIN" as const, status: "ACTIVE" };
describe("tenant authorization", () => {
  it("allows a member with permission in the requested organization", () => {
    expect(canAccessOrganization({ requestedOrganizationId: "org-a", membership: activeAdmin, permission: "members:read" })).toBe(true);
  });
  it("rejects a changed organization ID even for an administrator elsewhere", () => {
    expect(canAccessOrganization({ requestedOrganizationId: "org-b", membership: activeAdmin, permission: "members:read" })).toBe(false);
  });
  it("rejects missing, invited, and suspended memberships", () => {
    expect(canAccessOrganization({ requestedOrganizationId: "org-a", membership: null, permission: "organization:read" })).toBe(false);
    expect(canAccessOrganization({ requestedOrganizationId: "org-a", membership: { ...activeAdmin, status: "INVITED" }, permission: "organization:read" })).toBe(false);
  });
  it("does not give platform roles implicit tenant access", () => {
    expect(canAccessOrganization({ requestedOrganizationId: "org-a", membership: null, platformRole: "SUPER_ADMIN", permission: "members:read" })).toBe(false);
  });
  it("restricts employee permissions", () => {
    expect(canAccessOrganization({ requestedOrganizationId: "org-a", membership: { ...activeAdmin, role: "EMPLOYEE" }, permission: "members:manage" })).toBe(false);
  });
  it("uses a least-privilege permission matrix for workforce operations", () => {
    expect(canAccessOrganization({ requestedOrganizationId: "org-a", membership: { ...activeAdmin, role: "HR_MANAGER" }, permission: "employees:manage" })).toBe(true);
    expect(canAccessOrganization({ requestedOrganizationId: "org-a", membership: { ...activeAdmin, role: "PAYROLL_OFFICER" }, permission: "employees:manage" })).toBe(false);
    expect(canAccessOrganization({ requestedOrganizationId: "org-a", membership: { ...activeAdmin, role: "EMPLOYEE" }, permission: "structure:manage" })).toBe(false);
  });
  it("rejects memberships in suspended organizations", () => {
    expect(canAccessOrganization({ requestedOrganizationId: "org-a", membership: { ...activeAdmin, organizationStatus: "SUSPENDED" }, permission: "organization:read" })).toBe(false);
  });
  it("keeps payroll preparation, approval, and employee access scoped by role", () => {
    const member = (role: typeof activeAdmin.role | "PAYROLL_OFFICER" | "APPROVER" | "AUDITOR" | "HR_MANAGER" | "EMPLOYEE") => ({ organizationId: "org-a", role, status: "ACTIVE" });
    expect(canAccessOrganization({ requestedOrganizationId: "org-a", membership: member("PAYROLL_OFFICER"), permission: "payroll:runs:prepare" })).toBe(true);
    expect(canAccessOrganization({ requestedOrganizationId: "org-a", membership: member("PAYROLL_OFFICER"), permission: "payroll:runs:approve" })).toBe(false);
    expect(canAccessOrganization({ requestedOrganizationId: "org-a", membership: member("APPROVER"), permission: "payroll:runs:approve" })).toBe(true);
    expect(canAccessOrganization({ requestedOrganizationId: "org-a", membership: member("HR_MANAGER"), permission: "payroll:compensation:manage" })).toBe(true);
    expect(canAccessOrganization({ requestedOrganizationId: "org-a", membership: member("HR_MANAGER"), permission: "payroll:read" })).toBe(false);
    expect(canAccessOrganization({ requestedOrganizationId: "org-a", membership: member("EMPLOYEE"), permission: "payroll:read" })).toBe(false);
    expect(canAccessOrganization({ requestedOrganizationId: "org-b", membership: member("APPROVER"), permission: "payroll:runs:approve" })).toBe(false);
  });
});

describe("organization input validation", () => {
  it("normalizes a valid organization slug", () => {
    expect(createOrganizationSchema.parse({ name: "  Acme  ", slug: "acme-ng" })).toEqual({ name: "Acme", slug: "acme-ng" });
  });
  it("rejects malformed slugs and unexpected fields", () => {
    expect(createOrganizationSchema.safeParse({ name: "Acme", slug: "Bad Slug" }).success).toBe(false);
    expect(createOrganizationSchema.safeParse({ name: "Acme", slug: "acme", isAdmin: true }).success).toBe(false);
  });
});

describe("Phase 2 validation", () => {
  it("applies the initial Nigerian organization defaults", () => {
    expect(organizationCreateSchema.parse({ name: "Acme Ltd" })).toMatchObject({ country: "NG", currency: "NGN", timeZone: "Africa/Lagos" });
  });
  it("normalizes employee identifiers and rejects platform-role assignment input", () => {
    expect(employeeCreateSchema.parse({ employeeNumber: " staff-01 ", firstName: "A", lastName: "B" }).employeeNumber).toBe("STAFF-01");
    expect(organizationCreateSchema.safeParse({ name: "Acme", platformRole: "SUPER_ADMIN" }).success).toBe(false);
  });
  it("does not allow an organization invitation to grant platform or owner roles", () => {
    expect(invitationCreateSchema.safeParse({ email: "new@example.com", role: "OWNER" }).success).toBe(false);
    expect(invitationCreateSchema.safeParse({ email: "new@example.com", role: "SUPER_ADMIN" }).success).toBe(false);
  });
});
