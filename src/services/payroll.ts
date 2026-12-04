import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { componentSchema } from "@/lib/validation/payroll";
import type { compensationSchema, manualInputSchema, payrollSettingsSchema, periodSchema } from "@/lib/validation/payroll";
import { requireOrganizationPermission, ServiceError } from "@/services/organizations";
import { calculatePayroll, type PayrollEmployeeInput, type PayrollLineInput } from "@/services/payroll-calculator";
import { validatePayrollPeriod } from "@/services/payroll-rules";
import type { z } from "zod";

type SettingsInput = z.infer<typeof payrollSettingsSchema>;
type ComponentInput = z.infer<typeof componentSchema>;
type CompensationInput = z.infer<typeof compensationSchema>;
type PeriodInput = z.infer<typeof periodSchema>;
type ManualInput = z.infer<typeof manualInputSchema>;
type Tx = Prisma.TransactionClient;

function amount(value: number | null | undefined) {
  return value == null ? null : BigInt(value);
}
function dayStart(date: Date) { return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())); }
function overlaps(aStart: Date, aEnd: Date | null, bStart: Date, bEnd: Date | null) {
  return (aEnd == null || bStart <= aEnd) && (bEnd == null || aStart <= bEnd);
}
function activeEntirePeriod(from: Date, to: Date | null, periodStart: Date, periodEnd: Date) {
  return from <= periodStart && (to == null || to >= periodEnd);
}
function serviceError(code: string, message: string, status = 409) { return new ServiceError(code, message, status); }

function jsonValue(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value, (_key, item: unknown) => typeof item === "bigint" ? item.toString() : item)) as Prisma.InputJsonValue;
}

async function audit(tx: Tx, input: { organizationId: string; actorId: string; entityType: string; entityId: string; action: string; reason?: string; summary?: unknown }) {
  await tx.payrollAuditEvent.create({ data: { organizationId: input.organizationId, actorId: input.actorId, entityType: input.entityType, entityId: input.entityId, action: input.action, reason: input.reason ?? null, ...(input.summary === undefined ? {} : { summary: jsonValue(input.summary) }) } });
}

export async function getPayrollSettings(input: { userId: string; organizationId: string }) {
  await requireOrganizationPermission({ ...input, permission: "payroll:read" });
  const [settings, organization] = await Promise.all([
    db.payrollSettings.findUnique({ where: { organizationId: input.organizationId } }),
    db.organization.findFirst({ where: { id: input.organizationId, status: "ACTIVE" }, select: { currency: true } }),
  ]);
  if (!organization) throw serviceError("NOT_FOUND", "Organization not found.", 404);
  return settings ?? { id: null, organizationId: input.organizationId, frequency: "MONTHLY" as const, currency: organization.currency, minorUnitDigits: 2, periodStartDay: 1, createdAt: null, updatedAt: null };
}

export async function updatePayrollSettings(input: { userId: string; organizationId: string; data: SettingsInput }) {
  await requireOrganizationPermission({ ...input, permission: "payroll:settings:manage" });
  const organization = await db.organization.findFirst({ where: { id: input.organizationId, status: "ACTIVE" }, select: { currency: true } });
  if (!organization) throw serviceError("NOT_FOUND", "Organization not found.", 404);
  return db.$transaction(async (tx) => {
    const current = await tx.payrollSettings.findUnique({ where: { organizationId: input.organizationId } });
    const nextCurrency = input.data.currency;
    if ((current?.currency ?? organization.currency) !== nextCurrency) {
      const hasRun = await tx.payrollRun.count({ where: { organizationId: input.organizationId } });
      const hasComp = await tx.employeeCompensation.count({ where: { organizationId: input.organizationId } });
      const hasComponents = await tx.payrollComponent.count({ where: { organizationId: input.organizationId } });
      if (hasRun || hasComp || hasComponents) throw serviceError("CURRENCY_IN_USE", "Payroll currency cannot change after compensation, components, or payroll runs exist.");
    }
    if ((current?.minorUnitDigits ?? 2) !== input.data.minorUnitDigits) {
      const [hasRun, hasComp, hasComponents] = await Promise.all([
        tx.payrollRun.count({ where: { organizationId: input.organizationId } }),
        tx.employeeCompensation.count({ where: { organizationId: input.organizationId } }),
        tx.payrollComponent.count({ where: { organizationId: input.organizationId } }),
      ]);
      if (hasRun || hasComp || hasComponents) throw serviceError("PRECISION_IN_USE", "Minor-unit precision cannot change after components, compensation, or payroll runs exist.");
    }
    const settings = await tx.payrollSettings.upsert({ where: { organizationId: input.organizationId }, create: { organizationId: input.organizationId, ...input.data }, update: input.data });
    await audit(tx, { organizationId: input.organizationId, actorId: input.userId, entityType: "PayrollSettings", entityId: settings.id, action: "UPDATED", summary: { previous: current ?? { currency: organization.currency }, current: settings } });
    return settings;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function listPayrollComponents(input: { userId: string; organizationId: string; includeInactive?: boolean }) {
  try { await requireOrganizationPermission({ ...input, permission: "payroll:read" }); }
  catch (error) {
    if (!(error instanceof ServiceError) || error.code !== "FORBIDDEN") throw error;
    await requireOrganizationPermission({ ...input, permission: "payroll:compensation:read" });
  }
  return db.payrollComponent.findMany({ where: { organizationId: input.organizationId, ...(input.includeInactive ? {} : { status: "ACTIVE" }) }, orderBy: [{ type: "asc" }, { name: "asc" }] });
}

export async function createPayrollComponent(input: { userId: string; organizationId: string; data: ComponentInput }) {
  await requireOrganizationPermission({ ...input, permission: "payroll:components:manage" });
  const component = await db.$transaction(async (tx) => {
    const created = await tx.payrollComponent.create({ data: { ...input.data, amountMinor: amount(input.data.amountMinor), nameKey: input.data.name.trim().toLocaleLowerCase("en"), effectiveFrom: dayStart(input.data.effectiveFrom), effectiveTo: input.data.effectiveTo ? dayStart(input.data.effectiveTo) : null, organizationId: input.organizationId } });
    await audit(tx, { organizationId: input.organizationId, actorId: input.userId, entityType: "PayrollComponent", entityId: created.id, action: "CREATED", summary: created });
    return created;
  });
  return component;
}

export async function updatePayrollComponent(input: { userId: string; organizationId: string; componentId: string; data: Partial<ComponentInput> & { status?: "ACTIVE" | "INACTIVE" } }) {
  await requireOrganizationPermission({ ...input, permission: "payroll:components:manage" });
  return db.$transaction(async (tx) => {
    const old = await tx.payrollComponent.findFirst({ where: { id: input.componentId, organizationId: input.organizationId } });
    if (!old) throw serviceError("NOT_FOUND", "Payroll component not found.", 404);
    const { status: requestedStatus, ...fields } = input.data;
    const status = requestedStatus ?? old.status;
    const merged = componentSchema.safeParse({ name: old.name, type: old.type, method: old.method, amountMinor: old.amountMinor == null ? null : Number(old.amountMinor), rateBasisPoints: old.rateBasisPoints, effectiveFrom: old.effectiveFrom, effectiveTo: old.effectiveTo, ...fields });
    if (!merged.success) throw serviceError("INVALID_COMPONENT", "Component settings are inconsistent.", 400);
    const value = merged.data;
    const data = { name: value.name, nameKey: value.name.toLocaleLowerCase("en"), type: value.type, method: value.method, amountMinor: amount(value.amountMinor), rateBasisPoints: value.rateBasisPoints ?? null, effectiveFrom: dayStart(value.effectiveFrom), effectiveTo: value.effectiveTo ? dayStart(value.effectiveTo) : null, status };
    const next = await tx.payrollComponent.update({ where: { id: old.id }, data });
    await audit(tx, { organizationId: input.organizationId, actorId: input.userId, entityType: "PayrollComponent", entityId: old.id, action: input.data.status === "INACTIVE" ? "DEACTIVATED" : "UPDATED", summary: { previous: old, current: next } });
    return next;
  });
}

export async function listEmployeeCompensations(input: { userId: string; organizationId: string; employeeId?: string }) {
  await requireOrganizationPermission({ ...input, permission: "payroll:compensation:read" });
  return db.employeeCompensation.findMany({ where: { organizationId: input.organizationId, ...(input.employeeId ? { employeeId: input.employeeId } : {}) }, include: { employee: { select: { id: true, employeeNumber: true, firstName: true, lastName: true } }, components: { include: { component: true } } }, orderBy: [{ employeeId: "asc" }, { effectiveFrom: "desc" }] });
}

export async function createEmployeeCompensation(input: { userId: string; organizationId: string; data: CompensationInput }) {
  await requireOrganizationPermission({ ...input, permission: "payroll:compensation:manage" });
  const start = dayStart(input.data.effectiveFrom);
  const end = input.data.effectiveTo ? dayStart(input.data.effectiveTo) : null;
  return db.$transaction(async (tx) => {
    const [settings, organization] = await Promise.all([
      tx.payrollSettings.findUnique({ where: { organizationId: input.organizationId } }),
      tx.organization.findFirst({ where: { id: input.organizationId, status: "ACTIVE" }, select: { currency: true } }),
    ]);
    const employee = await tx.employee.findFirst({ where: { id: input.data.employeeId, organizationId: input.organizationId, status: "ACTIVE" }, select: { id: true } });
    if (!employee) throw serviceError("NOT_FOUND", "Active employee not found.", 404);
    const previous = await tx.employeeCompensation.findMany({ where: { organizationId: input.organizationId, employeeId: employee.id } });
    const overlap = previous.find((row) => overlaps(start, end, row.effectiveFrom, row.effectiveTo));
    if (overlap) throw serviceError("COMPENSATION_OVERLAP", "Compensation dates overlap an existing employee record.");
    const componentIds = input.data.components.map((item) => item.componentId);
    const components = componentIds.length ? await tx.payrollComponent.findMany({ where: { organizationId: input.organizationId, id: { in: componentIds }, status: "ACTIVE" } }) : [];
    if (components.length !== componentIds.length) throw serviceError("RELATED_RECORD_NOT_FOUND", "A compensation component is missing or belongs to another organization.", 400);
    const componentById = new Map(components.map((component) => [component.id, component]));
    for (const assignment of input.data.components) {
      const component = componentById.get(assignment.componentId)!;
      if (component.method === "MANUAL") throw serviceError("INVALID_COMPONENT", "Manual components are entered against an individual payroll run, not compensation.", 400);
      if (component.method === "FIXED" && assignment.rateBasisPoints != null) throw serviceError("INVALID_COMPONENT", "Fixed components cannot have a percentage override.", 400);
      if (component.method === "PERCENTAGE_OF_BASE" && assignment.amountMinor != null) throw serviceError("INVALID_COMPONENT", "Percentage components cannot have a fixed amount override.", 400);
    }
    const baseSalary = BigInt(input.data.baseSalaryMinor);
    const record = await tx.employeeCompensation.create({ data: {
      organizationId: input.organizationId, employeeId: employee.id, baseSalaryMinor: baseSalary, currency: settings?.currency ?? organization?.currency ?? "NGN", effectiveFrom: start, effectiveTo: end, createdById: input.userId,
      components: { create: input.data.components.map((item) => ({ componentId: item.componentId, amountMinor: amount(item.amountMinor), rateBasisPoints: item.rateBasisPoints ?? null })) },
    }, include: { components: { include: { component: true } } } });
    await audit(tx, { organizationId: input.organizationId, actorId: input.userId, entityType: "EmployeeCompensation", entityId: record.id, action: "CREATED", summary: { ...record, baseSalaryMinor: record.baseSalaryMinor.toString() } });
    return record;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function closeEmployeeCompensation(input: { userId: string; organizationId: string; compensationId: string; effectiveTo: Date }) {
  await requireOrganizationPermission({ ...input, permission: "payroll:compensation:manage" });
  const end = dayStart(input.effectiveTo);
  return db.$transaction(async (tx) => {
    const current = await tx.employeeCompensation.findFirst({ where: { id: input.compensationId, organizationId: input.organizationId } });
    if (!current) throw serviceError("NOT_FOUND", "Compensation record not found.", 404);
    if (end < current.effectiveFrom || (current.effectiveTo && end > current.effectiveTo)) throw serviceError("INVALID_DATE_RANGE", "Compensation end date is outside its effective range.", 400);
    const runs = await tx.payrollRun.count({ where: { organizationId: input.organizationId, status: { notIn: ["DRAFT", "CANCELLED"] }, period: { startDate: { lte: end }, endDate: { gte: current.effectiveFrom } } } });
    if (runs) throw serviceError("COMPENSATION_SNAPSHOTTED", "Compensation used in a calculated payroll cannot be changed.");
    const changed = await tx.employeeCompensation.update({ where: { id: current.id }, data: { effectiveTo: end } });
    await audit(tx, { organizationId: input.organizationId, actorId: input.userId, entityType: "EmployeeCompensation", entityId: current.id, action: "CLOSED", summary: { previousEffectiveTo: current.effectiveTo, effectiveTo: end } });
    return changed;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function listPayrollPeriods(input: { userId: string; organizationId: string }) {
  await requireOrganizationPermission({ ...input, permission: "payroll:read" });
  return db.payrollPeriod.findMany({ where: { organizationId: input.organizationId }, include: { run: { select: { id: true, status: true } } }, orderBy: { startDate: "desc" } });
}

export async function createPayrollPeriod(input: { userId: string; organizationId: string; data: PeriodInput }) {
  await requireOrganizationPermission({ ...input, permission: "payroll:periods:manage" });
  const startDate = dayStart(input.data.startDate); const endDate = dayStart(input.data.endDate); const payDate = input.data.payDate ? dayStart(input.data.payDate) : null;
  return db.$transaction(async (tx) => {
    const settings = await tx.payrollSettings.findUnique({ where: { organizationId: input.organizationId } });
    const periodIssue = validatePayrollPeriod({ startDate, endDate, frequency: settings?.frequency ?? "MONTHLY", periodStartDay: settings?.periodStartDay ?? 1 });
    if (periodIssue) throw serviceError("INVALID_PERIOD", periodIssue, 400);
    const overlap = await tx.payrollPeriod.findFirst({ where: { organizationId: input.organizationId, startDate: { lte: endDate }, endDate: { gte: startDate } } });
    if (overlap) throw serviceError("PERIOD_OVERLAP", "Payroll periods cannot overlap.");
    const period = await tx.payrollPeriod.create({ data: { organizationId: input.organizationId, startDate, endDate, payDate } });
    await audit(tx, { organizationId: input.organizationId, actorId: input.userId, entityType: "PayrollPeriod", entityId: period.id, action: "CREATED", summary: period });
    return period;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function closePayrollPeriod(input: { userId: string; organizationId: string; periodId: string }) {
  await requireOrganizationPermission({ ...input, permission: "payroll:periods:manage" });
  return db.$transaction(async (tx) => {
    const period = await tx.payrollPeriod.findFirst({ where: { id: input.periodId, organizationId: input.organizationId }, include: { run: true } });
    if (!period) throw serviceError("NOT_FOUND", "Payroll period not found.", 404);
    if (!period.run || !["FINALIZED", "CANCELLED"].includes(period.run.status)) throw serviceError("RUN_INCOMPLETE", "A period can close only after its run is finalized or cancelled.");
    const closed = await tx.payrollPeriod.update({ where: { id: period.id }, data: { status: "CLOSED" } });
    await audit(tx, { organizationId: input.organizationId, actorId: input.userId, entityType: "PayrollPeriod", entityId: period.id, action: "CLOSED", summary: { status: closed.status } });
    return closed;
  });
}

export async function listPayrollRuns(input: { userId: string; organizationId: string; page: number; pageSize: number }) {
  await requireOrganizationPermission({ ...input, permission: "payroll:read" });
  const where = { organizationId: input.organizationId };
  const [items, total] = await Promise.all([
    db.payrollRun.findMany({ where, include: { period: true }, orderBy: { createdAt: "desc" }, skip: (input.page - 1) * input.pageSize, take: input.pageSize }),
    db.payrollRun.count({ where }),
  ]);
  return { items: await Promise.all(items.map(async (run) => ({ ...run, latestCalculation: run.calculationVersion ? await db.payrollCalculationSnapshot.findUnique({ where: { runId_version: { runId: run.id, version: run.calculationVersion }, organizationId: input.organizationId }, select: { totals: true } }) : null }))), page: input.page, pageSize: input.pageSize, total };
}

export async function createPayrollRun(input: { userId: string; organizationId: string; periodId: string }) {
  await requireOrganizationPermission({ ...input, permission: "payroll:runs:prepare" });
  return db.$transaction(async (tx) => {
    const period = await tx.payrollPeriod.findFirst({ where: { id: input.periodId, organizationId: input.organizationId, status: "OPEN" } });
    if (!period) throw serviceError("NOT_FOUND", "Open payroll period not found.", 404);
    const settings = await tx.payrollSettings.findUnique({ where: { organizationId: input.organizationId } });
    const run = await tx.payrollRun.create({ data: { organizationId: input.organizationId, periodId: period.id, currency: settings?.currency ?? "NGN", createdById: input.userId } });
    await audit(tx, { organizationId: input.organizationId, actorId: input.userId, entityType: "PayrollRun", entityId: run.id, action: "CREATED", summary: { periodId: period.id, periodStart: period.startDate, periodEnd: period.endDate, currency: run.currency } });
    return run;
  });
}

export async function listPayrollManualInputs(input: { userId: string; organizationId: string; runId: string }) {
  await requireOrganizationPermission({ ...input, permission: "payroll:read" });
  const run = await db.payrollRun.findFirst({ where: { id: input.runId, organizationId: input.organizationId }, select: { id: true } });
  if (!run) throw serviceError("NOT_FOUND", "Payroll run not found.", 404);
  return db.payrollManualInput.findMany({ where: { organizationId: input.organizationId, runId: run.id }, include: { employee: { select: { employeeNumber: true, firstName: true, lastName: true } }, component: { select: { name: true, type: true } } }, orderBy: [{ employee: { lastName: "asc" } }, { component: { name: "asc" } }] });
}

export async function upsertPayrollManualInput(input: { userId: string; organizationId: string; runId: string; data: ManualInput }) {
  await requireOrganizationPermission({ ...input, permission: "payroll:runs:prepare" });
  return db.$transaction(async (tx) => {
    const run = await tx.payrollRun.findFirst({ where: { id: input.runId, organizationId: input.organizationId, status: "DRAFT" }, select: { id: true } });
    if (!run) throw serviceError("RUN_NOT_EDITABLE", "Only a draft payroll run can be edited.");
    const [employee, component] = await Promise.all([
      tx.employee.findFirst({ where: { id: input.data.employeeId, organizationId: input.organizationId, status: "ACTIVE" }, select: { id: true } }),
      tx.payrollComponent.findFirst({ where: { id: input.data.componentId, organizationId: input.organizationId, status: "ACTIVE", method: "MANUAL" }, select: { id: true, name: true, type: true } }),
    ]);
    if (!employee || !component) throw serviceError("RELATED_RECORD_NOT_FOUND", "Employee or manual payroll component not found in this organization.", 400);
    const previous = await tx.payrollManualInput.findFirst({ where: { organizationId: input.organizationId, runId: run.id, employeeId: employee.id, componentId: component.id }, select: { id: true, amountMinor: true, note: true } });
    const row = await tx.payrollManualInput.upsert({ where: { runId_employeeId_componentId: { runId: run.id, employeeId: employee.id, componentId: component.id } }, create: { organizationId: input.organizationId, runId: run.id, employeeId: employee.id, componentId: component.id, amountMinor: BigInt(input.data.amountMinor), note: input.data.note, createdById: input.userId, updatedById: input.userId }, update: { amountMinor: BigInt(input.data.amountMinor), note: input.data.note, updatedById: input.userId } });
    await audit(tx, { organizationId: input.organizationId, actorId: input.userId, entityType: "PayrollManualInput", entityId: row.id, action: previous ? "UPDATED" : "CREATED", reason: input.data.note, summary: { employeeId: row.employeeId, componentId: row.componentId, previousAmountMinor: previous?.amountMinor.toString() ?? null, amountMinor: row.amountMinor.toString(), previousNote: previous?.note ?? null } });
    return row;
  });
}

export async function calculatePayrollRun(input: { userId: string; organizationId: string; runId: string }) {
  await requireOrganizationPermission({ ...input, permission: "payroll:runs:prepare" });
  return db.$transaction(async (tx) => {
    const run = await tx.payrollRun.findFirst({ where: { id: input.runId, organizationId: input.organizationId }, include: { period: true } });
    if (!run) throw serviceError("NOT_FOUND", "Payroll run not found.", 404);
    if (run.status === "CALCULATED" && run.calculationVersion > 0) return tx.payrollResult.findMany({ where: { organizationId: input.organizationId, runId: run.id, calculationVersion: run.calculationVersion } });
    if (run.status !== "DRAFT") throw serviceError("RUN_NOT_CALCULABLE", "Only a draft payroll run can be calculated.");
    const settings = await tx.payrollSettings.findUnique({ where: { organizationId: input.organizationId } });
    const employees = await tx.employee.findMany({
      where: { organizationId: input.organizationId, status: "ACTIVE" },
      include: { compensations: {
        where: { effectiveFrom: { lte: run.period.startDate }, OR: [{ effectiveTo: null }, { effectiveTo: { gte: run.period.endDate } }] },
        include: { components: { include: { component: true } } },
      } },
    });
    const manualInputs = await tx.payrollManualInput.findMany({ where: { organizationId: input.organizationId, runId: run.id }, include: { component: true } });
    const problems: string[] = [];
    const calculationInputs: PayrollEmployeeInput[] = [];
    const snapshotEmployees: Array<Record<string, unknown>> = [];
    for (const employee of employees) {
      if (!employee.startDate) { problems.push(`${employee.employeeNumber}: employment start date is required for payroll`); continue; }
      if (dayStart(employee.startDate) > run.period.endDate) continue;
      if (dayStart(employee.startDate) > run.period.startDate) { problems.push(`${employee.employeeNumber}: mid-period starts are not prorated and must be resolved before calculation`); continue; }
      if (employee.compensations.length !== 1) { problems.push(`${employee.employeeNumber}: exactly one compensation must cover the entire period`); continue; }
      const compensation = employee.compensations[0];
      if (compensation.currency !== run.currency) { problems.push(`${employee.employeeNumber}: compensation currency differs from payroll currency`); continue; }
      const lines: PayrollLineInput[] = [];
      for (const assignment of compensation.components) {
        const component = assignment.component;
        if (component.status !== "ACTIVE" || !activeEntirePeriod(component.effectiveFrom, component.effectiveTo, run.period.startDate, run.period.endDate)) {
          problems.push(`${employee.employeeNumber}: ${component.name} is not active for the full period`); continue;
        }
        lines.push({ componentId: component.id, name: component.name, type: component.type, method: component.method, amountMinor: assignment.amountMinor == null ? component.amountMinor == null ? undefined : Number(component.amountMinor) : Number(assignment.amountMinor), rateBasisPoints: assignment.rateBasisPoints ?? component.rateBasisPoints ?? undefined });
      }
      for (const row of manualInputs.filter((manual) => manual.employeeId === employee.id)) {
        if (row.component.status !== "ACTIVE" || row.component.method !== "MANUAL" || !activeEntirePeriod(row.component.effectiveFrom, row.component.effectiveTo, run.period.startDate, run.period.endDate)) { problems.push(`${employee.employeeNumber}: ${row.component.name} is not an active manual component for the full period`); continue; }
        lines.push({ componentId: row.component.id, name: row.component.name, type: row.component.type, method: "MANUAL", manualAmountMinor: Number(row.amountMinor) });
      }
      calculationInputs.push({ employeeId: employee.id, employeeNumber: employee.employeeNumber, employeeName: `${employee.firstName} ${employee.lastName}`, baseSalaryMinor: Number(compensation.baseSalaryMinor), lines });
      snapshotEmployees.push({ employeeId: employee.id, employeeNumber: employee.employeeNumber, employeeName: `${employee.firstName} ${employee.lastName}`, compensationId: compensation.id, baseSalaryMinor: compensation.baseSalaryMinor.toString(), currency: compensation.currency, effectiveFrom: compensation.effectiveFrom, effectiveTo: compensation.effectiveTo, lines: lines.map((line) => ({ ...line, amountMinor: line.amountMinor, manualAmountMinor: line.manualAmountMinor })) });
    }
    if (problems.length) throw serviceError("PAYROLL_VALIDATION_FAILED", "Payroll inputs need correction before calculation.", 422);
    if (!calculationInputs.length) throw serviceError("NO_ELIGIBLE_EMPLOYEES", "No active employees with compensation are eligible for this full-period payroll.", 422);
    let calculated: ReturnType<typeof calculatePayroll>;
    try { calculated = calculatePayroll(calculationInputs); }
    catch (error) { throw serviceError("PAYROLL_VALIDATION_FAILED", error instanceof Error ? error.message : "Payroll calculation failed.", 422); }
    const version = run.calculationVersion + 1;
    const snapshotInputs = { settings: settings ?? { currency: run.currency, minorUnitDigits: 2 }, period: { startDate: run.period.startDate, endDate: run.period.endDate, payDate: run.period.payDate }, employees: snapshotEmployees };
    await tx.payrollCalculationSnapshot.create({ data: { organizationId: input.organizationId, runId: run.id, version, currency: run.currency, minorUnitDigits: settings?.minorUnitDigits ?? 2, inputs: jsonValue(snapshotInputs), totals: jsonValue(calculated.totals), createdById: input.userId } });
    const claimed = await tx.payrollRun.updateMany({ where: { id: run.id, organizationId: input.organizationId, status: "DRAFT", calculationVersion: run.calculationVersion }, data: { status: "CALCULATED", calculatedById: input.userId, calculatedAt: new Date(), calculationVersion: version, inputSnapshot: { settings: settings ?? { currency: run.currency, minorUnitDigits: 2 }, period: { startDate: run.period.startDate, endDate: run.period.endDate, payDate: run.period.payDate }, employees: snapshotEmployees, totals: calculated.totals } as Prisma.InputJsonValue } });
    if (claimed.count !== 1) throw serviceError("CONCURRENT_CHANGE", "Payroll run changed while calculation was in progress.");
    await tx.payrollResult.createMany({ data: calculated.employees.map((result) => ({ organizationId: input.organizationId, runId: run.id, calculationVersion: version, employeeId: result.employeeId, employeeNumber: result.employeeNumber, employeeName: result.employeeName, basePayMinor: BigInt(result.basePayMinor), earningsMinor: BigInt(result.earningsMinor), grossPayMinor: BigInt(result.grossPayMinor), deductionsMinor: BigInt(result.deductionsMinor), netPayMinor: BigInt(result.netPayMinor), breakdown: result.breakdown as Prisma.InputJsonValue })) });
    await audit(tx, { organizationId: input.organizationId, actorId: input.userId, entityType: "PayrollRun", entityId: run.id, action: "CALCULATED", summary: { version, employeeCount: calculated.employees.length, totals: calculated.totals } });
    return { version, totals: calculated.totals, employees: calculated.employees };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function transitionPayrollRun(input: { userId: string; organizationId: string; runId: string; action: "review" | "submit" | "approve" | "reject" | "finalize" | "reopen" | "cancel"; reason?: string }) {
  const permission = input.action === "review" || input.action === "submit" ? "payroll:runs:review" : input.action === "approve" || input.action === "reject" || input.action === "finalize" ? "payroll:runs:approve" : "payroll:runs:prepare";
  await requireOrganizationPermission({ ...input, permission });
  return db.$transaction(async (tx) => {
    const run = await tx.payrollRun.findFirst({ where: { id: input.runId, organizationId: input.organizationId } });
    if (!run) throw serviceError("NOT_FOUND", "Payroll run not found.", 404);
    const inputActors = await tx.payrollManualInput.findMany({ where: { organizationId: input.organizationId, runId: run.id }, select: { createdById: true, updatedById: true } });
    const preparerIds = [run.createdById, run.calculatedById, ...inputActors.flatMap((item) => [item.createdById, item.updatedById])];
    const now = new Date();
    let data: Prisma.PayrollRunUncheckedUpdateManyInput;
    let nextStatus: string;
    switch (input.action) {
      case "review":
        if (run.status !== "CALCULATED") throw serviceError("INVALID_TRANSITION", "Only a calculated run can enter review.");
        if (preparerIds.includes(input.userId)) throw serviceError("SEPARATION_OF_DUTIES", "A payroll preparer or calculator cannot review this payroll.", 403);
        data = { status: "IN_REVIEW", reviewedById: input.userId, reviewedAt: now }; nextStatus = "IN_REVIEW"; break;
      case "submit":
        if (run.status !== "IN_REVIEW" || run.reviewedById !== input.userId) throw serviceError("INVALID_TRANSITION", "Only the assigned reviewer can submit a run for approval.");
        data = { status: "PENDING_APPROVAL", submittedAt: now }; nextStatus = "PENDING_APPROVAL"; break;
      case "approve":
        if (run.status !== "PENDING_APPROVAL") throw serviceError("INVALID_TRANSITION", "Only a pending run can be approved.");
        if ([...preparerIds, run.reviewedById].includes(input.userId)) throw serviceError("SEPARATION_OF_DUTIES", "A payroll preparer, calculator, or reviewer cannot approve this payroll.", 403);
        data = { status: "APPROVED", approvedById: input.userId, approvedAt: now }; nextStatus = "APPROVED"; break;
      case "reject":
        if (run.status !== "PENDING_APPROVAL") throw serviceError("INVALID_TRANSITION", "Only a pending run can be rejected.");
        if (!input.reason?.trim()) throw serviceError("REASON_REQUIRED", "A rejection reason is required.", 400);
        if ([...preparerIds, run.reviewedById].includes(input.userId)) throw serviceError("SEPARATION_OF_DUTIES", "A payroll preparer, calculator, or reviewer cannot reject this payroll.", 403);
        data = { status: "REJECTED", rejectedById: input.userId, rejectedAt: now, rejectionReason: input.reason }; nextStatus = "REJECTED"; break;
      case "finalize":
        if (run.status !== "APPROVED") throw serviceError("INVALID_TRANSITION", "Only an approved run can be finalized.");
        if ([...preparerIds, run.reviewedById, run.approvedById].includes(input.userId)) throw serviceError("SEPARATION_OF_DUTIES", "A payroll preparer, calculator, reviewer, or approver cannot finalize this payroll.", 403);
        data = { status: "FINALIZED", finalizedById: input.userId, finalizedAt: now }; nextStatus = "FINALIZED"; break;
      case "reopen":
        if (run.status !== "REJECTED") throw serviceError("INVALID_TRANSITION", "Only a rejected run can return to draft.");
        data = { status: "DRAFT", calculatedById: null, calculatedAt: null, reviewedById: null, reviewedAt: null, approvedById: null, approvedAt: null, rejectedById: null, rejectedAt: null, rejectionReason: null }; nextStatus = "DRAFT"; break;
      case "cancel":
        if (run.status !== "DRAFT") throw serviceError("INVALID_TRANSITION", "Only an uncalculated draft run can be cancelled.");
        if (!input.reason?.trim()) throw serviceError("REASON_REQUIRED", "A cancellation reason is required.", 400);
        data = { status: "CANCELLED" }; nextStatus = "CANCELLED"; break;
    }
    const changed = await tx.payrollRun.updateMany({ where: { id: run.id, organizationId: input.organizationId, status: run.status }, data });
    if (changed.count !== 1) throw serviceError("CONCURRENT_CHANGE", "Payroll run changed during this action.");
    await audit(tx, { organizationId: input.organizationId, actorId: input.userId, entityType: "PayrollRun", entityId: run.id, action: input.action.toUpperCase(), reason: input.reason, summary: { previousStatus: run.status, status: nextStatus } });
    return tx.payrollRun.findFirstOrThrow({ where: { id: run.id, organizationId: input.organizationId } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function getPayrollRun(input: { userId: string; organizationId: string; runId: string }) {
  await requireOrganizationPermission({ ...input, permission: "payroll:read" });
  const run = await db.payrollRun.findFirst({ where: { id: input.runId, organizationId: input.organizationId }, include: { period: true } });
  if (!run) throw serviceError("NOT_FOUND", "Payroll run not found.", 404);
  const [results, manualInputs, snapshots] = await Promise.all([
    db.payrollResult.findMany({ where: { organizationId: input.organizationId, runId: run.id, calculationVersion: run.calculationVersion }, orderBy: { employeeName: "asc" } }),
    db.payrollManualInput.findMany({ where: { organizationId: input.organizationId, runId: run.id }, include: { employee: { select: { employeeNumber: true, firstName: true, lastName: true } }, component: { select: { name: true, type: true } } } }),
    db.payrollCalculationSnapshot.findMany({ where: { organizationId: input.organizationId, runId: run.id }, orderBy: { version: "asc" } }),
  ]);
  const auditEvents = await db.payrollAuditEvent.findMany({ where: { organizationId: input.organizationId, OR: [{ entityType: "PayrollRun", entityId: run.id }, { entityType: "PayrollManualInput", entityId: { in: manualInputs.map((item) => item.id) } }] }, include: { actor: { select: { id: true, name: true, email: true } } }, orderBy: { createdAt: "asc" } });
  return { ...run, results, manualInputs, auditEvents, snapshots };
}

export async function listPayrollAudit(input: { userId: string; organizationId: string; page: number; pageSize: number; entityType?: string; entityId?: string }) {
  await requireOrganizationPermission({ ...input, permission: "payroll:audit:read" });
  const where = { organizationId: input.organizationId, ...(input.entityType ? { entityType: input.entityType } : {}), ...(input.entityId ? { entityId: input.entityId } : {}) };
  const [items, total] = await Promise.all([
    db.payrollAuditEvent.findMany({ where, include: { actor: { select: { id: true, name: true, email: true } } }, orderBy: { createdAt: "desc" }, skip: (input.page - 1) * input.pageSize, take: input.pageSize }),
    db.payrollAuditEvent.count({ where }),
  ]);
  return { items, page: input.page, pageSize: input.pageSize, total };
}
