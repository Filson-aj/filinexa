import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { apiError, apiErrorFrom, apiSuccess } from "@/lib/api";
import { organizationIdSchema } from "@/lib/validation/organization";
import { listMembers } from "@/services/invitations";
import { listQuerySchema } from "@/lib/validation/workforce";

export async function GET(_request: Request, context: { params: Promise<{ organizationId: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return apiError("UNAUTHENTICATED", "Sign in to continue.", 401);
  const { organizationId } = await context.params;
  const parsed = organizationIdSchema.safeParse(organizationId);
  if (!parsed.success) return apiError("VALIDATION_ERROR", "Organization ID is invalid.", 400);
  const url = new URL(_request.url);
  const query = listQuerySchema.safeParse({ page: url.searchParams.get("page") ?? undefined, pageSize: url.searchParams.get("pageSize") ?? undefined, search: url.searchParams.get("search") ?? undefined });
  if (!query.success) return apiError("VALIDATION_ERROR", "Query validation failed.", 400, query.error.flatten());
  try { return apiSuccess(await listMembers({ userId: session.user.id, organizationId: parsed.data, ...query.data })); }
  catch (error) { return apiErrorFrom(error); }
}
