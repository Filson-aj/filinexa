import { apiError, apiErrorFrom, apiSuccess } from "@/lib/api";
import { getApiSession, unauthenticatedResponse } from "@/lib/api-auth";
import { positionUpdateSchema, resourceIdSchema } from "@/lib/validation/workforce";
import { updatePosition } from "@/services/workforce";

type Context = { params: Promise<{ organizationId: string; positionId: string }> };
export async function PATCH(request: Request, { params }: Context) {
  const session = await getApiSession(); if (!session) return unauthenticatedResponse();
  const values = await params;
  if (![values.organizationId, values.positionId].every((value) => resourceIdSchema.safeParse(value).success)) return apiError("VALIDATION_ERROR", "Resource ID is invalid.", 400);
  let body: unknown; try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Request body must be valid JSON.", 400); }
  const parsed = positionUpdateSchema.safeParse(body); if (!parsed.success) return apiError("VALIDATION_ERROR", "Request validation failed.", 400, parsed.error.flatten());
  try { return apiSuccess(await updatePosition({ userId: session.user.id, ...values, data: parsed.data })); }
  catch (error) { return apiErrorFrom(error); }
}
