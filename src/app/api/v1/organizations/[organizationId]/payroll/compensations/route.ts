import { parseBody, withPayrollSession } from "@/lib/payroll-api";
import { compensationSchema } from "@/lib/validation/payroll";
import { createEmployeeCompensation, listEmployeeCompensations } from "@/services/payroll";

type Context = { params: Promise<{ organizationId: string }> };
export async function GET(request: Request, { params }: Context) {
  const employeeId = new URL(request.url).searchParams.get("employeeId") ?? undefined;
  return withPayrollSession(params, (userId, organizationId) => listEmployeeCompensations({ userId, organizationId, employeeId }));
}
export async function POST(request: Request, { params }: Context) {
  const parsed = await parseBody(request, compensationSchema);
  if ("response" in parsed) return parsed.response;
  return withPayrollSession(params, (userId, organizationId) => createEmployeeCompensation({ userId, organizationId, data: parsed.data }), 201);
}
