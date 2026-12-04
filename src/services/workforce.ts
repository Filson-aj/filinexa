import { db } from "@/lib/db";
import type { departmentCreateSchema, departmentUpdateSchema, employeeCreateSchema, employeeUpdateSchema, positionCreateSchema, positionUpdateSchema } from "@/lib/validation/workforce";
import { requireOrganizationPermission, ServiceError } from "@/services/organizations";
import type { z } from "zod";

type EmployeeCreate = z.infer<typeof employeeCreateSchema>;
type EmployeeUpdate = z.infer<typeof employeeUpdateSchema>;
type DepartmentCreate = z.infer<typeof departmentCreateSchema>;
type DepartmentUpdate = z.infer<typeof departmentUpdateSchema>;
type PositionCreate = z.infer<typeof positionCreateSchema>;
type PositionUpdate = z.infer<typeof positionUpdateSchema>;

async function checkAssignments(organizationId: string, departmentId?: string | null, positionId?: string | null, validateDepartmentActive = true, validatePositionActive = true) {
  const department = departmentId ? await db.department.findFirst({ where: { id: departmentId, organizationId, ...(validateDepartmentActive ? { status: "ACTIVE" } : {}) }, select: { id: true } }) : null;
  if (departmentId && !department) throw new ServiceError("RELATED_RECORD_NOT_FOUND", "Department not found in this organization.", 400);
  const position = positionId ? await db.position.findFirst({ where: { id: positionId, organizationId, ...(validatePositionActive ? { status: "ACTIVE" } : {}) }, select: { id: true, departmentId: true } }) : null;
  if (positionId && !position) throw new ServiceError("RELATED_RECORD_NOT_FOUND", "Position not found in this organization.", 400);
  if (position?.departmentId && departmentId && position.departmentId !== departmentId) {
    throw new ServiceError("INVALID_ASSIGNMENT", "The selected position belongs to a different department.", 400);
  }
  return { departmentId: departmentId ?? position?.departmentId ?? null, positionId: position?.id ?? null };
}

async function resolveEmployeeUser(input: { organizationId: string; userId?: string | null; email?: string | null }) {
  if (!input.userId) return { userId: null, email: input.email?.trim().toLowerCase() ?? null };
  const user = await db.user.findUnique({ where: { id: input.userId }, select: { id: true, email: true } });
  if (!user || !input.email || user.email.trim().toLowerCase() !== input.email.trim().toLowerCase()) {
    throw new ServiceError("ACCOUNT_EMAIL_MISMATCH", "Employee email must match the associated Filinexa account.", 400);
  }
  return { userId: user.id, email: user.email.trim().toLowerCase() };
}

const employeeSelect = {
  id: true, organizationId: true, employeeNumber: true, firstName: true, lastName: true, email: true, phone: true,
  startDate: true, status: true, userId: true, departmentId: true, positionId: true, createdAt: true, updatedAt: true,
  department: { select: { id: true, name: true, status: true } },
  position: { select: { id: true, name: true, status: true } },
} as const;

export async function listEmployees(input: { userId: string; organizationId: string; page: number; pageSize: number; search?: string; status?: "ACTIVE" | "INACTIVE" }) {
  await requireOrganizationPermission({ ...input, permission: "employees:read" });
  const where = {
    organizationId: input.organizationId,
    ...(input.status ? { status: input.status } : {}),
    ...(input.search ? { OR: [
      { employeeNumber: { contains: input.search, mode: "insensitive" as const } },
      { firstName: { contains: input.search, mode: "insensitive" as const } },
      { lastName: { contains: input.search, mode: "insensitive" as const } },
      { email: { contains: input.search, mode: "insensitive" as const } },
    ] } : {}),
  };
  const [items, total] = await Promise.all([
    db.employee.findMany({ where, select: employeeSelect, orderBy: [{ lastName: "asc" }, { firstName: "asc" }], skip: (input.page - 1) * input.pageSize, take: input.pageSize }),
    db.employee.count({ where }),
  ]);
  return { items, page: input.page, pageSize: input.pageSize, total };
}

export async function getEmployee(input: { userId: string; organizationId: string; employeeId: string }) {
  await requireOrganizationPermission({ ...input, permission: "employees:read" });
  const employee = await db.employee.findFirst({ where: { id: input.employeeId, organizationId: input.organizationId }, select: employeeSelect });
  if (!employee) throw new ServiceError("NOT_FOUND", "Employee not found.", 404);
  return employee;
}

export async function createEmployee(input: { userId: string; organizationId: string; data: EmployeeCreate }) {
  await requireOrganizationPermission({ ...input, permission: "employees:manage" });
  const assigned = await checkAssignments(input.organizationId, input.data.departmentId, input.data.positionId);
  const identity = await resolveEmployeeUser({ organizationId: input.organizationId, userId: input.data.userId, email: input.data.email });
  return db.employee.create({ data: { ...input.data, ...assigned, ...identity, organizationId: input.organizationId }, select: employeeSelect });
}

export async function updateEmployee(input: { userId: string; organizationId: string; employeeId: string; data: EmployeeUpdate }) {
  await requireOrganizationPermission({ ...input, permission: "employees:manage" });
  const existing = await db.employee.findFirst({ where: { id: input.employeeId, organizationId: input.organizationId }, select: { id: true, userId: true, email: true, departmentId: true, positionId: true } });
  if (!existing) throw new ServiceError("NOT_FOUND", "Employee not found.", 404);
  const departmentId = input.data.departmentId === undefined ? existing.departmentId : input.data.departmentId;
  const positionId = input.data.positionId === undefined ? existing.positionId : input.data.positionId;
  const assigned = await checkAssignments(input.organizationId, departmentId, positionId, input.data.departmentId !== undefined, input.data.positionId !== undefined);
  const userId = input.data.userId === undefined ? existing.userId : input.data.userId;
  const email = input.data.email === undefined ? existing.email : input.data.email;
  const identity = await resolveEmployeeUser({ organizationId: input.organizationId, userId, email });
  const data = { ...input.data, ...assigned, ...identity };
  return db.employee.update({ where: { id: existing.id, organizationId: input.organizationId }, data, select: employeeSelect });
}

export async function listDepartments(input: { userId: string; organizationId: string; page: number; pageSize: number; search?: string; status?: "ACTIVE" | "INACTIVE" }) {
  await requireOrganizationPermission({ ...input, permission: "structure:read" });
  const where = { organizationId: input.organizationId, ...(input.status ? { status: input.status } : {}), ...(input.search ? { name: { contains: input.search, mode: "insensitive" as const } } : {}) };
  const [items, total] = await Promise.all([
    db.department.findMany({ where, orderBy: { name: "asc" }, skip: (input.page - 1) * input.pageSize, take: input.pageSize }),
    db.department.count({ where }),
  ]);
  return { items, page: input.page, pageSize: input.pageSize, total };
}

export async function createDepartment(input: { userId: string; organizationId: string; data: DepartmentCreate }) {
  await requireOrganizationPermission({ ...input, permission: "structure:manage" });
  return db.department.create({ data: { ...input.data, nameKey: input.data.name.toLowerCase(), organizationId: input.organizationId } });
}

export async function updateDepartment(input: { userId: string; organizationId: string; departmentId: string; data: DepartmentUpdate }) {
  await requireOrganizationPermission({ ...input, permission: "structure:manage" });
  return db.$transaction(async (tx) => {
    const result = await tx.department.updateMany({ where: { id: input.departmentId, organizationId: input.organizationId }, data: { ...input.data, ...(input.data.name ? { nameKey: input.data.name.toLowerCase() } : {}) } });
    if (result.count !== 1) throw new ServiceError("NOT_FOUND", "Department not found.", 404);
    if (input.data.status === "INACTIVE") {
      // Keep historical employee assignments, but stop positions in the inactive department being assigned going forward.
      await tx.position.updateMany({ where: { organizationId: input.organizationId, departmentId: input.departmentId, status: "ACTIVE" }, data: { status: "INACTIVE" } });
    }
    const department = await tx.department.findFirst({ where: { id: input.departmentId, organizationId: input.organizationId } });
    if (!department) throw new ServiceError("NOT_FOUND", "Department not found.", 404);
    return department;
  });
}

export async function listPositions(input: { userId: string; organizationId: string; page: number; pageSize: number; search?: string; status?: "ACTIVE" | "INACTIVE" }) {
  await requireOrganizationPermission({ ...input, permission: "structure:read" });
  const where = { organizationId: input.organizationId, ...(input.status ? { status: input.status } : {}), ...(input.search ? { name: { contains: input.search, mode: "insensitive" as const } } : {}) };
  const [items, total] = await Promise.all([
    db.position.findMany({ where, include: { department: { select: { id: true, name: true } } }, orderBy: { name: "asc" }, skip: (input.page - 1) * input.pageSize, take: input.pageSize }),
    db.position.count({ where }),
  ]);
  return { items, page: input.page, pageSize: input.pageSize, total };
}

export async function createPosition(input: { userId: string; organizationId: string; data: PositionCreate }) {
  await requireOrganizationPermission({ ...input, permission: "structure:manage" });
  if (input.data.departmentId) {
    const department = await db.department.findFirst({ where: { id: input.data.departmentId, organizationId: input.organizationId, status: "ACTIVE" }, select: { id: true } });
    if (!department) throw new ServiceError("RELATED_RECORD_NOT_FOUND", "Department not found in this organization.", 400);
  }
  return db.position.create({ data: { ...input.data, nameKey: input.data.name.toLowerCase(), organizationId: input.organizationId } });
}

export async function updatePosition(input: { userId: string; organizationId: string; positionId: string; data: PositionUpdate }) {
  await requireOrganizationPermission({ ...input, permission: "structure:manage" });
  if (input.data.departmentId) {
    const department = await db.department.findFirst({ where: { id: input.data.departmentId, organizationId: input.organizationId, status: "ACTIVE" }, select: { id: true } });
    if (!department) throw new ServiceError("RELATED_RECORD_NOT_FOUND", "Department not found in this organization.", 400);
  }
  const result = await db.position.updateMany({ where: { id: input.positionId, organizationId: input.organizationId }, data: { ...input.data, ...(input.data.name ? { nameKey: input.data.name.toLowerCase() } : {}) } });
  if (result.count !== 1) throw new ServiceError("NOT_FOUND", "Position not found.", 404);
  const position = await db.position.findFirst({ where: { id: input.positionId, organizationId: input.organizationId }, include: { department: { select: { id: true, name: true } } } });
  if (!position) throw new ServiceError("NOT_FOUND", "Position not found.", 404);
  return position;
}
