import { parseBody, withResourceSession } from "@/lib/payroll-api";
import { runActionSchema } from "@/lib/validation/payroll";
import { transitionPayrollRun } from "@/services/payroll";

const actions = ["reopen", "cancel"] as const;
type Context = { params: Promise<{ organizationId: string; runId: string; action: string }> };
export async function POST(request: Request, { params }: Context) {
  const values = await params;
  if (!actions.includes(values.action as typeof actions[number])) return (await import("@/lib/api")).apiError("NOT_FOUND", "Payroll action not found.", 404);
  const parsed = await parseBody(request, runActionSchema);
  if ("response" in parsed) return parsed.response;
  return withResourceSession(Promise.resolve({ organizationId: values.organizationId, resourceId: values.runId }), (userId, organizationId, runId) => transitionPayrollRun({ userId, organizationId, runId, action: values.action as typeof actions[number], reason: parsed.data.reason }));
}
