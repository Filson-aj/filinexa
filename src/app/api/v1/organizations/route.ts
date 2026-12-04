import { apiError, apiErrorFrom, apiSuccess } from "@/lib/api";
import { getApiSession, unauthenticatedResponse } from "@/lib/api-auth";
import { organizationCreateSchema } from "@/lib/validation/workforce";
import { createOrganization, listUserOrganizations } from "@/services/organizations";

export async function GET() {
  const session = await getApiSession();
  if (!session) return unauthenticatedResponse();
  try { return apiSuccess(await listUserOrganizations(session.user.id)); }
  catch (error) { return apiErrorFrom(error); }
}

export async function POST(request: Request) {
  const session = await getApiSession();
  if (!session) return unauthenticatedResponse();
  let body: unknown;
  try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Request body must be valid JSON.", 400); }
  const parsed = organizationCreateSchema.safeParse(body);
  if (!parsed.success) return apiError("VALIDATION_ERROR", "Request validation failed.", 400, parsed.error.flatten());
  try { return apiSuccess(await createOrganization({ userId: session.user.id, data: parsed.data }), 201); }
  catch (error) { return apiErrorFrom(error); }
}
