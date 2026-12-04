import { apiError, apiErrorFrom, apiSuccess } from "@/lib/api";
import { getApiSession, unauthenticatedResponse } from "@/lib/api-auth";
import { departmentUpdateSchema, resourceIdSchema } from "@/lib/validation/workforce";
import { updateDepartment } from "@/services/workforce";

type Context = { params: Promise<{ organizationId: string; departmentId: string }> };
export async function PATCH(request: Request, { params }: Context) {
  const session = await getApiSession(); if (!session) return unauthenticatedResponse();
  const values = await params;
  if (![values.organizationId, values.departmentId].every((value) => resourceIdSchema.safeParse(value).success)) return apiError("VALIDATION_ERROR", "Resource ID is invalid.", 400);
  let body: unknown; try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Request body must be valid JSON.", 400); }
  const parsed = departmentUpdateSchema.safeParse(body); if (!parsed.success) return apiError("VALIDATION_ERROR", "Request validation failed.", 400, parsed.error.flatten());
  try { return apiSuccess(await updateDepartment({ userId: session.user.id, ...values, data: parsed.data })); }
  catch (error) { return apiErrorFrom(error); }
}
