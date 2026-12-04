import { apiError, apiErrorFrom, apiSuccess } from "@/lib/api";
import { getApiSession, unauthenticatedResponse } from "@/lib/api-auth";
import { invitationCreateSchema, resourceIdSchema } from "@/lib/validation/workforce";
import { createInvitation, listInvitations } from "@/services/invitations";

type Context = { params: Promise<{ organizationId: string }> };
export async function GET(_request: Request, { params }: Context) {
  const session = await getApiSession(); if (!session) return unauthenticatedResponse();
  const { organizationId } = await params;
  if (!resourceIdSchema.safeParse(organizationId).success) return apiError("VALIDATION_ERROR", "Organization ID is invalid.", 400);
  try { return apiSuccess(await listInvitations({ userId: session.user.id, organizationId })); }
  catch (error) { return apiErrorFrom(error); }
}
export async function POST(request: Request, { params }: Context) {
  const session = await getApiSession(); if (!session) return unauthenticatedResponse();
  const { organizationId } = await params;
  if (!resourceIdSchema.safeParse(organizationId).success) return apiError("VALIDATION_ERROR", "Organization ID is invalid.", 400);
  let body: unknown; try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Request body must be valid JSON.", 400); }
  const parsed = invitationCreateSchema.safeParse(body);
  if (!parsed.success) return apiError("VALIDATION_ERROR", "Request validation failed.", 400, parsed.error.flatten());
  try { return apiSuccess(await createInvitation({ userId: session.user.id, organizationId, ...parsed.data }), 201); }
  catch (error) { return apiErrorFrom(error); }
}
