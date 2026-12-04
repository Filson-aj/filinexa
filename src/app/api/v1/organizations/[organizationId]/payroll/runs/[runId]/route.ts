import { withRunSession } from "@/lib/payroll-api";
import { getPayrollRun } from "@/services/payroll";
type Context = { params: Promise<{ organizationId: string; runId: string }> };
export function GET(_request: Request, { params }: Context) { return withRunSession(params, (userId, organizationId, runId) => getPayrollRun({ userId, organizationId, runId })); }
