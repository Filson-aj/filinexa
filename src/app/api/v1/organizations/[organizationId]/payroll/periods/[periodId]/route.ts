import { withResourceSession } from "@/lib/payroll-api";
import { closePayrollPeriod } from "@/services/payroll";

type Context = { params: Promise<{ organizationId: string; periodId: string }> };
export async function POST(_request: Request, { params }: Context) {
  return withResourceSession(params.then(({ organizationId, periodId }) => ({ organizationId, resourceId: periodId })), (userId, organizationId, periodId) => closePayrollPeriod({ userId, organizationId, periodId }));
}
