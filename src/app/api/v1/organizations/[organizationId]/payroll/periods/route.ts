import { parseBody, withPayrollSession } from "@/lib/payroll-api";
import { periodSchema } from "@/lib/validation/payroll";
import { createPayrollPeriod, listPayrollPeriods } from "@/services/payroll";

type Context = { params: Promise<{ organizationId: string }> };
export function GET(_request: Request, { params }: Context) { return withPayrollSession(params, (userId, organizationId) => listPayrollPeriods({ userId, organizationId })); }
export async function POST(request: Request, { params }: Context) {
  const parsed = await parseBody(request, periodSchema);
  if ("response" in parsed) return parsed.response;
  return withPayrollSession(params, (userId, organizationId) => createPayrollPeriod({ userId, organizationId, data: parsed.data }), 201);
}
