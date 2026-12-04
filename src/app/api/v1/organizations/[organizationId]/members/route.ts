import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { apiError, apiSuccess } from "@/lib/api";
import { organizationIdSchema } from "@/lib/validation/organization";
import { listOrganizationMembers, ServiceError } from "@/services/organizations";

export async function GET(_request: Request, context: { params: Promise<{ organizationId: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return apiError("UNAUTHENTICATED", "Sign in to continue.", 401);
  const { organizationId } = await context.params;
  const parsed = organizationIdSchema.safeParse(organizationId);
  if (!parsed.success) return apiError("VALIDATION_ERROR", "Organization ID is invalid.", 400);
  try {
    return apiSuccess(await listOrganizationMembers({ userId: session.user.id, organizationId: parsed.data }));
  } catch (error) {
    if (error instanceof ServiceError) return apiError(error.code, error.message, error.code === "FORBIDDEN" ? 403 : 404);
    throw error;
  }
}
