import { apiErrorFrom, apiSuccess } from "@/lib/api";
import { getApiSession, unauthenticatedResponse } from "@/lib/api-auth";
import { revokeInvitation } from "@/services/invitations";
import { resourceIdSchema } from "@/lib/validation/workforce";
import { apiError } from "@/lib/api";

export async function DELETE(_request: Request, { params }: { params: Promise<{ organizationId: string; invitationId: string }> }) {
  const session = await getApiSession(); if (!session) return unauthenticatedResponse();
  const values = await params;
  if (![values.organizationId, values.invitationId].every((value) => resourceIdSchema.safeParse(value).success)) return apiError("VALIDATION_ERROR", "Resource ID is invalid.", 400);
  try { return apiSuccess(await revokeInvitation({ userId: session.user.id, ...values })); }
  catch (error) { return apiErrorFrom(error); }
}
