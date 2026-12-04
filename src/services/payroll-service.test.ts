import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const settingsFind = vi.fn(); const orgFind = vi.fn(); const employeeFind = vi.fn(); const compensationFindMany = vi.fn(); const compensationCreate = vi.fn(); const componentFindMany = vi.fn(); const auditCreate = vi.fn(); const periodFind = vi.fn(); const periodCreate = vi.fn();
  const tx = {
    payrollSettings: { findUnique: settingsFind }, organization: { findFirst: orgFind }, employee: { findFirst: employeeFind },
    employeeCompensation: { findMany: compensationFindMany, create: compensationCreate }, payrollComponent: { findMany: componentFindMany },
    payrollAuditEvent: { create: auditCreate }, payrollPeriod: { findFirst: periodFind, create: periodCreate },
  };
  const transaction = vi.fn(); const requirePermission = vi.fn();
  return { settingsFind, orgFind, employeeFind, compensationFindMany, compensationCreate, componentFindMany, auditCreate, periodFind, periodCreate, tx, transaction, requirePermission };
});
vi.mock("@/lib/db", () => ({ db: { $transaction: mocks.transaction } }));
vi.mock("@/services/organizations", () => ({ requireOrganizationPermission: mocks.requirePermission, ServiceError: class ServiceError extends Error { constructor(public code: string, message: string, public status: number) { super(message); } } }));

import { createEmployeeCompensation, createPayrollPeriod } from "@/services/payroll";

describe("payroll tenant-scoped record services", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.transaction.mockImplementation((work: (tx: typeof mocks.tx) => unknown) => work(mocks.tx));
    mocks.requirePermission.mockResolvedValue(undefined);
    mocks.settingsFind.mockResolvedValue({ currency: "NGN", frequency: "MONTHLY", periodStartDay: 1, minorUnitDigits: 2 });
    mocks.orgFind.mockResolvedValue({ currency: "NGN" });
    mocks.employeeFind.mockResolvedValue({ id: "emp-a" });
    mocks.compensationFindMany.mockResolvedValue([]);
    mocks.componentFindMany.mockResolvedValue([]);
  });

  it("rejects a compensation record for an employee ID that is not in the requested organization", async () => {
    mocks.employeeFind.mockResolvedValue(null);
    await expect(createEmployeeCompensation({ userId: "hr-a", organizationId: "org-a", data: { employeeId: "emp-b", baseSalaryMinor: 100_000, effectiveFrom: new Date("2026-01-01Z"), components: [] } })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(mocks.employeeFind).toHaveBeenCalledWith({ where: { id: "emp-b", organizationId: "org-a", status: "ACTIVE" }, select: { id: true } });
    expect(mocks.compensationCreate).not.toHaveBeenCalled();
  });

  it("rejects overlapping compensation versions before creating a new one", async () => {
    mocks.compensationFindMany.mockResolvedValue([{ id: "old", effectiveFrom: new Date("2026-01-01Z"), effectiveTo: null }]);
    await expect(createEmployeeCompensation({ userId: "hr-a", organizationId: "org-a", data: { employeeId: "emp-a", baseSalaryMinor: 100_000, effectiveFrom: new Date("2026-02-01Z"), components: [] } })).rejects.toMatchObject({ code: "COMPENSATION_OVERLAP" });
    expect(mocks.compensationFindMany).toHaveBeenCalledWith({ where: { organizationId: "org-a", employeeId: "emp-a" } });
    expect(mocks.compensationCreate).not.toHaveBeenCalled();
  });

  it("rejects overlapping periods within a tenant and checks the org-scoped query", async () => {
    mocks.periodFind.mockResolvedValue({ id: "existing" });
    await expect(createPayrollPeriod({ userId: "pay-a", organizationId: "org-a", data: { startDate: new Date("2026-01-01Z"), endDate: new Date("2026-01-31Z") } })).rejects.toMatchObject({ code: "PERIOD_OVERLAP" });
    expect(mocks.periodFind).toHaveBeenCalledWith({ where: { organizationId: "org-a", startDate: { lte: new Date("2026-01-31T00:00:00.000Z") }, endDate: { gte: new Date("2026-01-01T00:00:00.000Z") } } });
    expect(mocks.periodCreate).not.toHaveBeenCalled();
  });
});
