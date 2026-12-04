import { beforeEach, describe, expect, it, vi } from "vitest";

const { memberFindUnique, departmentFindFirst, positionFindFirst, employeeCreate, employeeFindMany, employeeFindFirst, employeeUpdate, positionCreate, departmentUpdateMany, positionUpdateMany, departmentFindUnique, transaction } = vi.hoisted(() => {
  const tx = { department: { updateMany: vi.fn(), findFirst: vi.fn() }, position: { updateMany: vi.fn() } };
  return {
    memberFindUnique: vi.fn(), departmentFindFirst: vi.fn(), positionFindFirst: vi.fn(), employeeCreate: vi.fn(), employeeFindMany: vi.fn(), employeeFindFirst: vi.fn(), employeeUpdate: vi.fn(), positionCreate: vi.fn(),
    departmentUpdateMany: tx.department.updateMany, positionUpdateMany: tx.position.updateMany, departmentFindUnique: tx.department.findFirst,
    transaction: vi.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
  };
});
vi.mock("@/lib/db", () => ({ db: {
  membership: { findUnique: memberFindUnique },
  department: { findFirst: departmentFindFirst },
  position: { findFirst: positionFindFirst, create: positionCreate },
  employee: { create: employeeCreate, findMany: employeeFindMany, findFirst: employeeFindFirst, update: employeeUpdate },
  $transaction: transaction,
} }));

import { createEmployee, createPosition, listEmployees, updateDepartment, updateEmployee } from "@/services/workforce";

describe("tenant-scoped workforce services", () => {
  beforeEach(() => { vi.clearAllMocks(); });
  const owner = { organizationId: "org-a", role: "OWNER" as const, status: "ACTIVE", organization: { status: "ACTIVE" } };

  it("does not query employees when membership belongs to another tenant", async () => {
    memberFindUnique.mockResolvedValue(null);
    await expect(listEmployees({ userId: "user-a", organizationId: "org-b", page: 1, pageSize: 25 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(employeeFindMany).not.toHaveBeenCalled();
  });

  it("rejects a department from another organization before creating an employee", async () => {
    memberFindUnique.mockResolvedValue(owner); departmentFindFirst.mockResolvedValue(null);
    await expect(createEmployee({ userId: "user-a", organizationId: "org-a", data: { employeeNumber: "e-1", firstName: "A", lastName: "Person", departmentId: "foreign-dept" } })).rejects.toMatchObject({ code: "RELATED_RECORD_NOT_FOUND" });
    expect(employeeCreate).not.toHaveBeenCalled();
  });

  it("prevents assigning a department from another tenant to a position", async () => {
    memberFindUnique.mockResolvedValue(owner); departmentFindFirst.mockResolvedValue(null);
    await expect(createPosition({ userId: "user-a", organizationId: "org-a", data: { name: "Analyst", departmentId: "foreign-dept" } })).rejects.toMatchObject({ code: "RELATED_RECORD_NOT_FOUND" });
    expect(positionCreate).not.toHaveBeenCalled();
  });

  it("rejects employee writes from a role without employee management permission", async () => {
    memberFindUnique.mockResolvedValue({ ...owner, role: "PAYROLL_OFFICER" });
    await expect(createEmployee({ userId: "payroll-user", organizationId: "org-a", data: { employeeNumber: "e-1", firstName: "A", lastName: "Person" } })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(employeeCreate).not.toHaveBeenCalled();
  });

  it("deactivates positions in an inactive department while preserving employee assignments", async () => {
    memberFindUnique.mockResolvedValue(owner); departmentUpdateMany.mockResolvedValue({ count: 1 }); departmentFindUnique.mockResolvedValue({ id: "dept-a", status: "INACTIVE" });
    await updateDepartment({ userId: "user-a", organizationId: "org-a", departmentId: "dept-a", data: { status: "INACTIVE" } });
    expect(positionUpdateMany).toHaveBeenCalledWith({ where: { organizationId: "org-a", departmentId: "dept-a", status: "ACTIVE" }, data: { status: "INACTIVE" } });
    expect(transaction).toHaveBeenCalledOnce();
  });

  it("updates only an employee record scoped to the selected organization", async () => {
    memberFindUnique.mockResolvedValue(owner); employeeFindFirst.mockResolvedValue({ id: "employee-a", userId: null, email: "old@example.com", departmentId: null, positionId: null }); employeeUpdate.mockResolvedValue({ id: "employee-a", firstName: "Updated" });
    await updateEmployee({ userId: "user-a", organizationId: "org-a", employeeId: "employee-a", data: { firstName: "Updated" } });
    expect(employeeFindFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "employee-a", organizationId: "org-a" } }));
    expect(employeeUpdate).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "employee-a", organizationId: "org-a" }, data: expect.objectContaining({ firstName: "Updated" }) }));
  });
});
