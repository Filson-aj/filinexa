import { parseBody, withRunSession } from "@/lib/payroll-api";
import { runActionSchema } from "@/lib/validation/payroll";
import { transitionPayrollRun } from "@/services/payroll";
type Context = { params: Promise<{ organizationId: string; runId: string }> };
export async function POST(request: Request, { params }: Context) {
  const parsed = await parseBody(request, runActionSchema);
  if ("response" in parsed) return parsed.response;
  return withRunSession(params, (userId, organizationId, runId) => transitionPayrollRun({ userId, organizationId, runId, action: "reject", reason: parsed.data.reason }));
}
