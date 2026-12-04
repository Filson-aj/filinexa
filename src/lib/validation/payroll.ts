import { z } from "zod";

const currency = z.string().trim().toUpperCase().length(3);
const money = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const date = z.coerce.date();

export const payrollSettingsSchema = z.object({
  frequency: z.enum(["WEEKLY", "BIWEEKLY", "SEMIMONTHLY", "MONTHLY"]).optional(),
  currency,
  minorUnitDigits: z.number().int().min(0).max(4),
  periodStartDay: z.number().int().min(1).max(28),
}).strict();

export const componentSchema = z.object({
  name: z.string().trim().min(1).max(100),
  type: z.enum(["EARNING", "DEDUCTION"]),
  method: z.enum(["FIXED", "PERCENTAGE_OF_BASE", "MANUAL"]),
  amountMinor: money.nullable().optional(),
  rateBasisPoints: z.number().int().min(0).max(100_000).nullable().optional(),
  effectiveFrom: date,
  effectiveTo: date.nullable().optional(),
}).strict().superRefine((value, context) => {
  if (value.effectiveTo && value.effectiveTo < value.effectiveFrom) context.addIssue({ code: "custom", path: ["effectiveTo"], message: "End date must not be before start date." });
  if (value.method === "FIXED" && (value.amountMinor == null || value.rateBasisPoints != null)) context.addIssue({ code: "custom", path: ["amountMinor"], message: "Fixed components require an amount only." });
  if (value.method === "PERCENTAGE_OF_BASE" && (value.rateBasisPoints == null || value.amountMinor != null)) context.addIssue({ code: "custom", path: ["rateBasisPoints"], message: "Percentage components require a basis-point rate only." });
  if (value.method === "MANUAL" && (value.amountMinor != null || value.rateBasisPoints != null)) context.addIssue({ code: "custom", path: ["method"], message: "Manual components are entered for each payroll period." });
});
export const componentUpdateSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  type: z.enum(["EARNING", "DEDUCTION"]).optional(),
  method: z.enum(["FIXED", "PERCENTAGE_OF_BASE", "MANUAL"]).optional(),
  amountMinor: money.nullable().optional(),
  rateBasisPoints: z.number().int().min(0).max(100_000).nullable().optional(),
  effectiveFrom: date.optional(),
  effectiveTo: date.nullable().optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
}).strict();

export const compensationSchema = z.object({
  employeeId: z.string().trim().min(1).max(64),
  baseSalaryMinor: money,
  effectiveFrom: date,
  effectiveTo: date.nullable().optional(),
  components: z.array(z.object({ componentId: z.string().trim().min(1).max(64), amountMinor: money.nullable().optional(), rateBasisPoints: z.number().int().min(0).max(100_000).nullable().optional() }).strict()).max(100).default([]),
}).strict().superRefine((value, context) => {
  if (value.effectiveTo && value.effectiveTo < value.effectiveFrom) context.addIssue({ code: "custom", path: ["effectiveTo"], message: "End date must not be before start date." });
  if (new Set(value.components.map((item) => item.componentId)).size !== value.components.length) context.addIssue({ code: "custom", path: ["components"], message: "A component can only be assigned once." });
});

export const periodSchema = z.object({ startDate: date, endDate: date, payDate: date.nullable().optional() }).strict().refine((value) => value.startDate <= value.endDate, { path: ["endDate"], message: "End date must be on or after start date." }).refine((value) => !value.payDate || value.payDate >= value.endDate, { path: ["payDate"], message: "Pay date must not precede the period end." });

export const manualInputSchema = z.object({ employeeId: z.string().trim().min(1).max(64), componentId: z.string().trim().min(1).max(64), amountMinor: money, note: z.string().trim().min(3).max(500) }).strict();
export const runActionSchema = z.object({ reason: z.string().trim().min(3).max(500).optional() }).strict();
export const payrollListSchema = z.object({ page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(25), search: z.string().trim().max(100).optional() }).strict();
