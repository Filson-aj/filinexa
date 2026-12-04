import { withRunSession } from "@/lib/payroll-api";
import { transitionPayrollRun } from "@/services/payroll";
type Context = { params: Promise<{ organizationId: string; runId: string }> };
export async function POST(_request: Request, { params }: Context) { return withRunSession(params, (userId, organizationId, runId) => transitionPayrollRun({ userId, organizationId, runId, action: "finalize" })); }
