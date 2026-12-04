import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";

const { memberFindUnique, invitationFindUnique, invitationCreate, invitationUpdateMany, membershipCreate, transaction, txMembershipFindUnique } = vi.hoisted(() => {
  const tx = {
    user: { findUnique: vi.fn() },
    membership: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    invitation: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
  };
  return {
    memberFindUnique: vi.fn(), invitationFindUnique: tx.invitation.findUnique,
    invitationCreate: tx.invitation.create, invitationUpdateMany: tx.invitation.updateMany,
    membershipCreate: tx.membership.create,
    txMembershipFindUnique: tx.membership.findUnique,
    transaction: vi.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
  };
});
vi.mock("@/lib/db", () => ({ db: {
  membership: { findUnique: memberFindUnique },
  invitation: { findUnique: invitationFindUnique, updateMany: invitationUpdateMany },
  $transaction: transaction,
} }));

import { acceptInvitation, createInvitation, revokeInvitation } from "@/services/invitations";

describe("invitation workflows", () => {
  beforeEach(() => { vi.clearAllMocks(); });
  afterEach(() => { vi.unstubAllEnvs(); });
  const owner = { organizationId: "org-a", role: "OWNER" as const, status: "ACTIVE", organization: { status: "ACTIVE" } };

  it("stores only a hash and returns a one-time development token", async () => {
    vi.stubEnv("NODE_ENV", "development");
    memberFindUnique.mockResolvedValue(owner);
    invitationCreate.mockImplementation(async ({ data, select }: { data: { tokenHash: string }; select: unknown }) => ({ id: "invite-1", email: "person@example.com", role: "EMPLOYEE", status: "PENDING", expiresAt: new Date(Date.now() + 1000), createdAt: new Date(), selected: select, hash: data.tokenHash }));
    const result = await createInvitation({ userId: "owner-1", organizationId: "org-a", email: " Person@Example.com ", role: "EMPLOYEE" });
    expect(result.acceptanceToken).toHaveLength(43);
    const savedHash = (invitationCreate.mock.calls[0]?.[0] as { data: { tokenHash: string } }).data.tokenHash;
    expect(savedHash).toBe(createHash("sha256").update(result.acceptanceToken).digest("hex"));
    expect(savedHash).not.toBe(result.acceptanceToken);
    expect(result.invitation).not.toHaveProperty("tokenHash");
  });

  it("does not create or expose invitations outside development without email delivery", async () => {
    vi.stubEnv("NODE_ENV", "production");
    await expect(createInvitation({ userId: "owner-1", organizationId: "org-a", email: "person@example.com", role: "EMPLOYEE" })).rejects.toMatchObject({ code: "INVITATION_DELIVERY_UNAVAILABLE", status: 503 });
    expect(memberFindUnique).not.toHaveBeenCalled();
  });

  it("rejects an unrelated signed-in account and does not create a membership", async () => {
    const invitation = { id: "invite-1", organizationId: "org-a", email: "person@example.com", role: "EMPLOYEE", tokenHash: "hashed", status: "PENDING", expiresAt: new Date(Date.now() + 60_000) };
    invitationFindUnique.mockResolvedValue(invitation);
    await expect(acceptInvitation({ userId: "other-user", email: "other@example.com", token: "a".repeat(43) })).rejects.toMatchObject({ code: "INVITATION_INVALID" });
    expect(membershipCreate).not.toHaveBeenCalled();
    expect(invitationUpdateMany).not.toHaveBeenCalled();
  });

  it("accepts a matching invitation in one transaction and creates the scoped membership", async () => {
    const token = "b".repeat(43);
    const invitation = { id: "invite-2", organizationId: "org-a", email: "person@example.com", role: "EMPLOYEE", tokenHash: createHash("sha256").update(token).digest("hex"), status: "PENDING", expiresAt: new Date(Date.now() + 60_000) };
    invitationFindUnique.mockResolvedValue(invitation); invitationUpdateMany.mockResolvedValue({ count: 1 }); txMembershipFindUnique.mockResolvedValue(null); membershipCreate.mockResolvedValue({ id: "membership-2" });
    await expect(acceptInvitation({ userId: "user-b", email: "Person@Example.com", token })).resolves.toEqual({ organizationId: "org-a", role: "EMPLOYEE" });
    expect(invitationUpdateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: "invite-2", email: "person@example.com", status: "PENDING" }), data: expect.objectContaining({ status: "ACCEPTED", acceptedById: "user-b" }) }));
    expect(membershipCreate).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ userId: "user-b", organizationId: "org-a", role: "EMPLOYEE", status: "ACTIVE" }) }));
  });

  it("rejects a second concurrent acceptance when the conditional token update loses", async () => {
    const token = "c".repeat(43);
    const invitation = { id: "invite-3", organizationId: "org-a", email: "person@example.com", role: "EMPLOYEE", tokenHash: createHash("sha256").update(token).digest("hex"), status: "PENDING", expiresAt: new Date(Date.now() + 60_000) };
    invitationFindUnique.mockResolvedValue(invitation); invitationUpdateMany.mockResolvedValue({ count: 0 });
    await expect(acceptInvitation({ userId: "user-b", email: "person@example.com", token })).rejects.toMatchObject({ code: "INVITATION_INVALID" });
    expect(membershipCreate).not.toHaveBeenCalled();
  });

  it("marks expired invitations unusable before accepting", async () => {
    invitationFindUnique.mockResolvedValue({ id: "invite-1", status: "PENDING", expiresAt: new Date(Date.now() - 1000) });
    invitationUpdateMany.mockResolvedValue({ count: 1 });
    await expect(acceptInvitation({ userId: "user-a", email: "person@example.com", token: "a".repeat(43) })).rejects.toMatchObject({ code: "INVITATION_INVALID" });
    expect(invitationUpdateMany).toHaveBeenCalledWith(expect.objectContaining({ data: { status: "EXPIRED" } }));
    expect(transaction).not.toHaveBeenCalled();
  });

  it("revokes only a pending invitation inside the authorized organization", async () => {
    memberFindUnique.mockResolvedValue(owner); invitationUpdateMany.mockResolvedValue({ count: 1 });
    await expect(revokeInvitation({ userId: "owner-1", organizationId: "org-a", invitationId: "invite-4" })).resolves.toEqual({ id: "invite-4", status: "REVOKED" });
    expect(invitationUpdateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: "invite-4", organizationId: "org-a", status: "PENDING" }), data: expect.objectContaining({ status: "REVOKED" }) }));
  });

  it("does not create duplicate pending invitations", async () => {
    vi.stubEnv("NODE_ENV", "development");
    memberFindUnique.mockResolvedValue(owner);
    invitationFindUnique.mockResolvedValue({ id: "invite-old", status: "PENDING", expiresAt: new Date(Date.now() + 60_000) });
    await expect(createInvitation({ userId: "owner-1", organizationId: "org-a", email: "person@example.com", role: "EMPLOYEE" })).rejects.toMatchObject({ code: "INVITATION_EXISTS" });
    expect(invitationCreate).not.toHaveBeenCalled();
  });
});
