import { apiError, apiErrorFrom, apiSuccess } from "@/lib/api";
import { getApiSession, unauthenticatedResponse } from "@/lib/api-auth";
import { departmentCreateSchema, listQuerySchema, resourceIdSchema } from "@/lib/validation/workforce";
import { createDepartment, listDepartments } from "@/services/workforce";

type Context = { params: Promise<{ organizationId: string }> };
export async function GET(request: Request, { params }: Context) {
  const session = await getApiSession(); if (!session) return unauthenticatedResponse();
  if (!resourceIdSchema.safeParse((await params).organizationId).success) return apiError("VALIDATION_ERROR", "Organization ID is invalid.", 400);
  const url = new URL(request.url); const query = listQuerySchema.safeParse({ page: url.searchParams.get("page") ?? undefined, pageSize: url.searchParams.get("pageSize") ?? undefined, search: url.searchParams.get("search") ?? undefined, status: url.searchParams.get("status") ?? undefined });
  if (!query.success || (query.data.status && !["ACTIVE", "INACTIVE"].includes(query.data.status))) return apiError("VALIDATION_ERROR", "Query validation failed.", 400, query.success ? undefined : query.error.flatten());
  try { return apiSuccess(await listDepartments({ userId: session.user.id, ...(await params), ...query.data, status: query.data.status as "ACTIVE" | "INACTIVE" | undefined })); }
  catch (error) { return apiErrorFrom(error); }
}
export async function POST(request: Request, { params }: Context) {
  const session = await getApiSession(); if (!session) return unauthenticatedResponse();
  if (!resourceIdSchema.safeParse((await params).organizationId).success) return apiError("VALIDATION_ERROR", "Organization ID is invalid.", 400);
  let body: unknown; try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Request body must be valid JSON.", 400); }
  const parsed = departmentCreateSchema.safeParse(body); if (!parsed.success) return apiError("VALIDATION_ERROR", "Request validation failed.", 400, parsed.error.flatten());
  try { return apiSuccess(await createDepartment({ userId: session.user.id, ...(await params), data: parsed.data }), 201); }
  catch (error) { return apiErrorFrom(error); }
}
