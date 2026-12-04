import { apiError, apiErrorFrom, apiSuccess } from "@/lib/api";
import { getApiSession, unauthenticatedResponse } from "@/lib/api-auth";
import { z } from "zod";
import { removeMember, updateMemberRole } from "@/services/invitations";
import { resourceIdSchema } from "@/lib/validation/workforce";

const schema = z.object({ role: z.enum(["ADMIN", "HR_MANAGER", "PAYROLL_OFFICER", "FINANCE_OFFICER", "APPROVER", "AUDITOR", "EMPLOYEE"]) }).strict();
type Context = { params: Promise<{ organizationId: string; membershipId: string }> };
export async function PATCH(request: Request, { params }: Context) {
  const session = await getApiSession(); if (!session) return unauthenticatedResponse();
  const values = await params;
  if (![values.organizationId, values.membershipId].every((value) => resourceIdSchema.safeParse(value).success)) return apiError("VALIDATION_ERROR", "Resource ID is invalid.", 400);
  let body: unknown; try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Request body must be valid JSON.", 400); }
  const parsed = schema.safeParse(body); if (!parsed.success) return apiError("VALIDATION_ERROR", "Request validation failed.", 400, parsed.error.flatten());
  try { return apiSuccess(await updateMemberRole({ userId: session.user.id, ...values, role: parsed.data.role })); }
  catch (error) { return apiErrorFrom(error); }
}
export async function DELETE(_request: Request, { params }: Context) {
  const session = await getApiSession(); if (!session) return unauthenticatedResponse();
  const values = await params;
  if (![values.organizationId, values.membershipId].every((value) => resourceIdSchema.safeParse(value).success)) return apiError("VALIDATION_ERROR", "Resource ID is invalid.", 400);
  try { return apiSuccess(await removeMember({ userId: session.user.id, ...values })); }
  catch (error) { return apiErrorFrom(error); }
}
