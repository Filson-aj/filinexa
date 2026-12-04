import { beforeEach, describe, expect, it, vi } from "vitest";

const { memberFindUnique, memberFindMany, organizationCreate, membershipCreate, organizationUpdateMany, organizationFindFirst, organizationFindUnique, transaction } = vi.hoisted(() => {
  const tx = { organization: { create: vi.fn() }, membership: { create: vi.fn() } };
  return {
    memberFindUnique: vi.fn(), memberFindMany: vi.fn(), organizationCreate: tx.organization.create, membershipCreate: tx.membership.create,
    organizationUpdateMany: vi.fn(), organizationFindFirst: vi.fn(), organizationFindUnique: vi.fn(), transaction: vi.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
  };
});
vi.mock("@/lib/db", () => ({ db: {
  membership: { findUnique: memberFindUnique, findMany: memberFindMany },
  organization: { updateMany: organizationUpdateMany, findFirst: organizationFindFirst, findUniqueOrThrow: organizationFindUnique },
  $transaction: transaction,
} }));

import { createOrganization, getOrganization, listUserOrganizations, updateOrganization } from "@/services/organizations";

describe("organization management services", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it("creates the organization and owner membership atomically with Nigeria defaults", async () => {
    organizationCreate.mockResolvedValue({ id: "org-new", name: "Acme", country: "NG", currency: "NGN", timeZone: "Africa/Lagos" });
    membershipCreate.mockResolvedValue({ id: "member-new" });
    const result = await createOrganization({ userId: "user-a", data: { name: "Acme", displayName: undefined, contactEmail: undefined, contactPhone: undefined, addressLine1: undefined, addressLine2: undefined, city: undefined, state: undefined, postalCode: undefined, country: "NG", currency: "NGN", timeZone: "Africa/Lagos" } });
    expect(result.role).toBe("OWNER");
    expect(organizationCreate).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ country: "NG", currency: "NGN", timeZone: "Africa/Lagos" }) }));
    expect(membershipCreate).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ userId: "user-a", organizationId: "org-new", role: "OWNER", status: "ACTIVE" }) }));
    expect(transaction).toHaveBeenCalledOnce();
  });

  it("does not read another tenant's organization settings", async () => {
    memberFindUnique.mockResolvedValue(null);
    await expect(getOrganization({ userId: "user-a", organizationId: "org-b" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(organizationFindFirst).not.toHaveBeenCalled();
  });

  it("rejects settings updates before writing when the user lacks an active membership", async () => {
    memberFindUnique.mockResolvedValue(null);
    await expect(updateOrganization({ userId: "user-a", organizationId: "org-b", data: { name: "Changed" } })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(organizationUpdateMany).not.toHaveBeenCalled();
  });

  it("allows an active owner to update basic settings within the organization", async () => {
    memberFindUnique.mockResolvedValue({ organizationId: "org-a", role: "OWNER", status: "ACTIVE", organization: { status: "ACTIVE" } });
    organizationUpdateMany.mockResolvedValue({ count: 1 }); organizationFindUnique.mockResolvedValue({ id: "org-a", name: "Acme Updated" });
    await expect(updateOrganization({ userId: "owner-a", organizationId: "org-a", data: { name: "Acme Updated", currency: "NGN" } })).resolves.toMatchObject({ name: "Acme Updated" });
    expect(organizationUpdateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "org-a", status: "ACTIVE" }, data: { name: "Acme Updated", currency: "NGN" } }));
  });

  it("lists only the signed-in user's active organization memberships for switching", async () => {
    memberFindMany.mockResolvedValue([{ role: "OWNER", organization: { id: "org-a", name: "Acme", displayName: null, slug: "acme", country: "NG", currency: "NGN", timeZone: "Africa/Lagos" } }]);
    await expect(listUserOrganizations("user-a")).resolves.toEqual([{ id: "org-a", name: "Acme", displayName: null, slug: "acme", country: "NG", currency: "NGN", timeZone: "Africa/Lagos", role: "OWNER" }]);
    expect(memberFindMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: "user-a", status: "ACTIVE", organization: { status: "ACTIVE" } } }));
  });
});
