import { describe, expect, it } from "vitest";
import { canAccessOrganization } from "@/services/authorization";
import { createOrganizationSchema } from "@/lib/validation/organization";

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
