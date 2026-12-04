import { parseBody, withRunSession } from "@/lib/payroll-api";
import { manualInputSchema } from "@/lib/validation/payroll";
import { listPayrollManualInputs, upsertPayrollManualInput } from "@/services/payroll";
type Context = { params: Promise<{ organizationId: string; runId: string }> };
export function GET(_request: Request, { params }: Context) { return withRunSession(params, (userId, organizationId, runId) => listPayrollManualInputs({ userId, organizationId, runId })); }
export async function POST(request: Request, { params }: Context) {
  const parsed = await parseBody(request, manualInputSchema);
  if ("response" in parsed) return parsed.response;
  return withRunSession(params, (userId, organizationId, runId) => upsertPayrollManualInput({ userId, organizationId, runId, data: parsed.data }), 201);
}
