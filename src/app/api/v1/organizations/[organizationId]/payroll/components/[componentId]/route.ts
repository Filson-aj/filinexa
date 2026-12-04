import { parseBody, withResourceSession } from "@/lib/payroll-api";
import { componentUpdateSchema } from "@/lib/validation/payroll";
import { updatePayrollComponent } from "@/services/payroll";

type Context = { params: Promise<{ organizationId: string; componentId: string }> };
export async function PATCH(request: Request, { params }: Context) {
  const parsed = await parseBody(request, componentUpdateSchema);
  if ("response" in parsed) return parsed.response;
  return withResourceSession(params.then(({ organizationId, componentId }) => ({ organizationId, resourceId: componentId })), (userId, organizationId, componentId) => updatePayrollComponent({ userId, organizationId, componentId, data: parsed.data }));
}
