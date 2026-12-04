import { z } from "zod";

const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();
const email = z.string().trim().toLowerCase().email().max(254);
const optionalCode = z.string().trim().max(32).transform((value) => value.toUpperCase() || null).nullable().optional();

export const organizationCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  displayName: optionalText(120),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).min(2).max(60).optional(),
  contactEmail: email.nullable().optional(),
  contactPhone: optionalText(32),
  addressLine1: optionalText(160), addressLine2: optionalText(160),
  city: optionalText(80), state: optionalText(80), postalCode: optionalText(24),
  country: z.string().trim().toUpperCase().length(2).default("NG"),
  currency: z.string().trim().toUpperCase().length(3).default("NGN"),
  timeZone: z.string().trim().min(3).max(64).default("Africa/Lagos"),
}).strict();

export const organizationUpdateSchema = organizationCreateSchema.omit({ slug: true, country: true, currency: true, timeZone: true })
  .extend({ country: z.string().trim().toUpperCase().length(2).optional(), currency: z.string().trim().toUpperCase().length(3).optional(), timeZone: z.string().trim().min(3).max(64).optional() }).partial().strict();

export const invitationCreateSchema = z.object({
  email,
  role: z.enum(["ADMIN", "HR_MANAGER", "PAYROLL_OFFICER", "FINANCE_OFFICER", "APPROVER", "AUDITOR", "EMPLOYEE"]),
}).strict();
export const invitationAcceptSchema = z.object({ token: z.string().min(32).max(256) }).strict();

export const employeeCreateSchema = z.object({
  employeeNumber: z.string().trim().toUpperCase().min(1).max(40),
  firstName: z.string().trim().min(1).max(80), lastName: z.string().trim().min(1).max(80),
  email: email.optional(), phone: optionalText(32), startDate: z.coerce.date().optional(),
  departmentId: z.string().min(1).nullable().optional(), positionId: z.string().min(1).nullable().optional(),
  userId: z.string().min(1).nullable().optional(),
}).strict();
export const employeeUpdateSchema = employeeCreateSchema.omit({ employeeNumber: true }).partial().strict().extend({
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
});

export const departmentCreateSchema = z.object({
  name: z.string().trim().transform((value) => value.replace(/\s+/g, " ")).pipe(z.string().min(1).max(100)), code: optionalCode, description: optionalText(500),
}).strict();
export const departmentUpdateSchema = departmentCreateSchema.partial().strict().extend({ status: z.enum(["ACTIVE", "INACTIVE"]).optional() });
export const positionCreateSchema = departmentCreateSchema.extend({ departmentId: z.string().min(1).nullable().optional() }).strict();
export const positionUpdateSchema = positionCreateSchema.partial().strict().extend({ status: z.enum(["ACTIVE", "INACTIVE"]).optional() });

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().max(100).optional(),
  status: z.string().optional(),
}).strict();

export const resourceIdSchema = z.string().trim().min(1).max(64);
