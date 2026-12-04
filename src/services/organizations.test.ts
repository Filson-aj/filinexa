import { beforeEach, describe, expect, it, vi } from "vitest";

const { findUnique, findMany } = vi.hoisted(() => ({ findUnique: vi.fn(), findMany: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { membership: { findUnique, findMany } } }));

import { listOrganizationMembers } from "@/services/organizations";

describe("organization member service", () => {
  beforeEach(() => { vi.resetAllMocks(); });

  it("checks active membership for this user and scopes returned members to that organization", async () => {
    findUnique.mockResolvedValue({ organizationId: "org-a", role: "ADMIN", status: "ACTIVE", organization: { status: "ACTIVE" } });
    findMany.mockResolvedValue([]);
    await listOrganizationMembers({ userId: "user-a", organizationId: "org-a" });

    expect(findUnique).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId_organizationId: { userId: "user-a", organizationId: "org-a" } },
    }));
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { organizationId: "org-a", status: "ACTIVE" },
    }));
  });

  it("rejects a non-member before querying tenant records", async () => {
    findUnique.mockResolvedValue(null);
    await expect(listOrganizationMembers({ userId: "user-a", organizationId: "org-b" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(findMany).not.toHaveBeenCalled();
  });
});
