import { apiError, apiErrorFrom, apiSuccess } from "@/lib/api";
import { getApiSession, unauthenticatedResponse } from "@/lib/api-auth";
import { invitationAcceptSchema } from "@/lib/validation/workforce";
import { acceptInvitation } from "@/services/invitations";

export async function POST(request: Request) {
  const session = await getApiSession(); if (!session) return unauthenticatedResponse();
  let body: unknown; try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Request body must be valid JSON.", 400); }
  const parsed = invitationAcceptSchema.safeParse(body);
  if (!parsed.success) return apiError("VALIDATION_ERROR", "Request validation failed.", 400, parsed.error.flatten());
  try { return apiSuccess(await acceptInvitation({ userId: session.user.id, email: session.user.email, token: parsed.data.token })); }
  catch (error) { return apiErrorFrom(error); }
}
