import { parseBody, withPayrollSession } from "@/lib/payroll-api";
import { componentSchema } from "@/lib/validation/payroll";
import { createPayrollComponent, listPayrollComponents } from "@/services/payroll";

type Context = { params: Promise<{ organizationId: string }> };
export function GET(_request: Request, { params }: Context) { return withPayrollSession(params, (userId, organizationId) => listPayrollComponents({ userId, organizationId, includeInactive: true })); }
export async function POST(request: Request, { params }: Context) {
  const parsed = await parseBody(request, componentSchema);
  if ("response" in parsed) return parsed.response;
  return withPayrollSession(params, (userId, organizationId) => createPayrollComponent({ userId, organizationId, data: parsed.data }), 201);
}
