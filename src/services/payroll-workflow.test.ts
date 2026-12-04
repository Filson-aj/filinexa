import { beforeEach, describe, expect, it, vi } from "vitest";

const { findFirst, updateMany, findFirstOrThrow, auditCreate, manualFindMany, transaction, requirePermission } = vi.hoisted(() => {
  const findFirst = vi.fn(); const updateMany = vi.fn(); const findFirstOrThrow = vi.fn(); const auditCreate = vi.fn();
  const manualFindMany = vi.fn();
  const transaction = vi.fn(); const requirePermission = vi.fn();
  const tx = { payrollRun: { findFirst, updateMany, findFirstOrThrow }, payrollManualInput: { findMany: manualFindMany }, payrollAuditEvent: { create: auditCreate } };
  transaction.mockImplementation((work: (value: typeof tx) => unknown) => work(tx));
  return { findFirst, updateMany, findFirstOrThrow, auditCreate, manualFindMany, transaction, requirePermission };
});

vi.mock("@/lib/db", () => ({ db: { $transaction: transaction } }));
vi.mock("@/services/organizations", () => ({ requireOrganizationPermission: requirePermission, ServiceError: class ServiceError extends Error { constructor(public code: string, message: string, public status: number) { super(message); } } }));

import { transitionPayrollRun } from "@/services/payroll";

describe("payroll approval workflow", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    transaction.mockImplementation((work: (value: unknown) => unknown) => work({ payrollRun: { findFirst, updateMany, findFirstOrThrow }, payrollManualInput: { findMany: manualFindMany }, payrollAuditEvent: { create: auditCreate } }));
    requirePermission.mockResolvedValue(undefined);
    updateMany.mockResolvedValue({ count: 1 });
    findFirstOrThrow.mockResolvedValue({ id: "run-1", status: "APPROVED" });
    manualFindMany.mockResolvedValue([]);
  });

  it("scopes the run lookup by organization and rejects a preparer approving their own run", async () => {
    findFirst.mockResolvedValue({ id: "run-1", organizationId: "org-a", status: "PENDING_APPROVAL", createdById: "prep", calculatedById: "prep", reviewedById: "reviewer" });
    await expect(transitionPayrollRun({ userId: "prep", organizationId: "org-a", runId: "run-1", action: "approve" })).rejects.toMatchObject({ code: "SEPARATION_OF_DUTIES", status: 403 });
    expect(findFirst).toHaveBeenCalledWith({ where: { id: "run-1", organizationId: "org-a" } });
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("requires a rejection reason and records a distinct authorized approver", async () => {
    findFirst.mockResolvedValue({ id: "run-1", organizationId: "org-a", status: "PENDING_APPROVAL", createdById: "prep", calculatedById: "prep", reviewedById: "reviewer" });
    await expect(transitionPayrollRun({ userId: "approver", organizationId: "org-a", runId: "run-1", action: "reject" })).rejects.toMatchObject({ code: "REASON_REQUIRED" });
    expect(updateMany).not.toHaveBeenCalled();
    findFirst.mockResolvedValue({ id: "run-1", organizationId: "org-a", status: "PENDING_APPROVAL", createdById: "prep", calculatedById: "prep", reviewedById: "reviewer" });
    await transitionPayrollRun({ userId: "approver", organizationId: "org-a", runId: "run-1", action: "approve" });
    expect(requirePermission).toHaveBeenLastCalledWith({ userId: "approver", organizationId: "org-a", runId: "run-1", action: "approve", permission: "payroll:runs:approve" });
    expect(updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "run-1", organizationId: "org-a", status: "PENDING_APPROVAL" }, data: expect.objectContaining({ status: "APPROVED", approvedById: "approver" }) }));
    expect(auditCreate).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ organizationId: "org-a", actorId: "approver", action: "APPROVE" }) }));
  });

  it("does not allow a person who entered a manual payroll input to approve the run", async () => {
    findFirst.mockResolvedValue({ id: "run-1", organizationId: "org-a", status: "PENDING_APPROVAL", createdById: "prep", calculatedById: "calc", reviewedById: "reviewer" });
    manualFindMany.mockResolvedValue([{ createdById: "contributor", updatedById: "contributor" }]);
    await expect(transitionPayrollRun({ userId: "contributor", organizationId: "org-a", runId: "run-1", action: "approve" })).rejects.toMatchObject({ code: "SEPARATION_OF_DUTIES" });
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("rejects invalid lifecycle transitions instead of writing them", async () => {
    findFirst.mockResolvedValue({ id: "run-1", organizationId: "org-a", status: "FINALIZED", createdById: "prep" });
    await expect(transitionPayrollRun({ userId: "approver", organizationId: "org-a", runId: "run-1", action: "approve" })).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
    expect(updateMany).not.toHaveBeenCalled();
  });
});
