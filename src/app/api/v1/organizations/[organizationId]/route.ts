import { apiError, apiErrorFrom, apiSuccess } from "@/lib/api";
import { getApiSession, unauthenticatedResponse } from "@/lib/api-auth";
import { organizationUpdateSchema, resourceIdSchema } from "@/lib/validation/workforce";
import { getOrganization, updateOrganization } from "@/services/organizations";

type Context = { params: Promise<{ organizationId: string }> };
export async function GET(_request: Request, { params }: Context) {
  const session = await getApiSession(); if (!session) return unauthenticatedResponse();
  const { organizationId } = await params;
  if (!resourceIdSchema.safeParse(organizationId).success) return apiError("VALIDATION_ERROR", "Organization ID is invalid.", 400);
  try { return apiSuccess(await getOrganization({ userId: session.user.id, organizationId })); }
  catch (error) { return apiErrorFrom(error); }
}
export async function PATCH(request: Request, { params }: Context) {
  const session = await getApiSession(); if (!session) return unauthenticatedResponse();
  const { organizationId } = await params;
  if (!resourceIdSchema.safeParse(organizationId).success) return apiError("VALIDATION_ERROR", "Organization ID is invalid.", 400);
  let body: unknown; try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Request body must be valid JSON.", 400); }
  const parsed = organizationUpdateSchema.safeParse(body);
  if (!parsed.success) return apiError("VALIDATION_ERROR", "Request validation failed.", 400, parsed.error.flatten());
  try { return apiSuccess(await updateOrganization({ userId: session.user.id, organizationId, data: parsed.data })); }
  catch (error) { return apiErrorFrom(error); }
}
