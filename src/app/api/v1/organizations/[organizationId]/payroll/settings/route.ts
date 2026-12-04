import { parseBody, withPayrollSession } from "@/lib/payroll-api";
import { payrollSettingsSchema } from "@/lib/validation/payroll";
import { getPayrollSettings, updatePayrollSettings } from "@/services/payroll";

type Context = { params: Promise<{ organizationId: string }> };
export function GET(_request: Request, { params }: Context) { return withPayrollSession(params, (userId, organizationId) => getPayrollSettings({ userId, organizationId })); }
export async function PATCH(request: Request, { params }: Context) {
  const parsed = await parseBody(request, payrollSettingsSchema);
  if ("response" in parsed) return parsed.response;
  return withPayrollSession(params, (userId, organizationId) => updatePayrollSettings({ userId, organizationId, data: parsed.data }));
}
