import { parseBody, withResourceSession } from "@/lib/payroll-api";
import { z } from "zod";
import { closeEmployeeCompensation } from "@/services/payroll";

const closeSchema = z.object({ effectiveTo: z.coerce.date() }).strict();
type Context = { params: Promise<{ organizationId: string; compensationId: string }> };
export async function PATCH(request: Request, { params }: Context) {
  const parsed = await parseBody(request, closeSchema);
  if ("response" in parsed) return parsed.response;
  return withResourceSession(params.then(({ organizationId, compensationId }) => ({ organizationId, resourceId: compensationId })), (userId, organizationId, compensationId) => closeEmployeeCompensation({ userId, organizationId, compensationId, effectiveTo: parsed.data.effectiveTo }));
}
