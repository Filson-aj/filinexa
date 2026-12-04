import { validationError } from "@/lib/api";
import { parseBody, withPayrollSession } from "@/lib/payroll-api";
import { payrollListSchema } from "@/lib/validation/payroll";
import { createPayrollRun, listPayrollRuns } from "@/services/payroll";
import { z } from "zod";
type Context = { params: Promise<{ organizationId: string }> };
const createSchema = z.object({ periodId: z.string().trim().min(1).max(64) }).strict();
export async function GET(request: Request, { params }: Context) {
  const parsed = payrollListSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams.entries()));
  if (!parsed.success) return validationError(parsed.error);
  return withPayrollSession(params, (userId, organizationId) => listPayrollRuns({ userId, organizationId, ...parsed.data }));
}
export async function POST(request: Request, { params }: Context) {
  const parsed = await parseBody(request, createSchema);
  if ("response" in parsed) return parsed.response;
  return withPayrollSession(params, (userId, organizationId) => createPayrollRun({ userId, organizationId, periodId: parsed.data.periodId }), 201);
}
