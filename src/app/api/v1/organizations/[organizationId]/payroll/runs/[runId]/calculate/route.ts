import { withRunSession } from "@/lib/payroll-api";
import { calculatePayrollRun } from "@/services/payroll";
type Context = { params: Promise<{ organizationId: string; runId: string }> };
export async function POST(_request: Request, { params }: Context) { return withRunSession(params, (userId, organizationId, runId) => calculatePayrollRun({ userId, organizationId, runId })); }
