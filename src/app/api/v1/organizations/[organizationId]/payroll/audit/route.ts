import { validationError } from "@/lib/api";
import { withPayrollSession } from "@/lib/payroll-api";
import { payrollListSchema } from "@/lib/validation/payroll";
import { listPayrollAudit } from "@/services/payroll";
type Context = { params: Promise<{ organizationId: string }> };
export async function GET(request: Request, { params }: Context) {
  const url = new URL(request.url);
  const parsed = payrollListSchema.safeParse({ page: url.searchParams.get("page") ?? undefined, pageSize: url.searchParams.get("pageSize") ?? undefined });
  if (!parsed.success) return validationError(parsed.error);
  const entityType = url.searchParams.get("entityType") ?? undefined;
  const entityId = url.searchParams.get("entityId") ?? undefined;
  return withPayrollSession(params, (userId, organizationId) => listPayrollAudit({ userId, organizationId, ...parsed.data, entityType, entityId }));
}
