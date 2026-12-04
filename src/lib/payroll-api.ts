import { apiError, apiErrorFrom, apiSuccess } from "@/lib/api";
import { getApiSession, unauthenticatedResponse } from "@/lib/api-auth";
import { resourceIdSchema } from "@/lib/validation/workforce";
import { z } from "zod";

export async function withPayrollSession<T>(paramsPromise: Promise<{ organizationId: string }>, work: (actorId: string, organizationId: string) => Promise<T>, status = 200) {
  const session = await getApiSession();
  if (!session) return unauthenticatedResponse();
  const { organizationId } = await paramsPromise;
  if (!resourceIdSchema.safeParse(organizationId).success) return apiError("VALIDATION_ERROR", "Organization ID is invalid.", 400);
  try { return apiSuccess(await work(session.user.id, organizationId), status); }
  catch (error) { return apiErrorFrom(error); }
}

export async function parseBody<T>(request: Request, schema: z.ZodType<T>) {
  let body: unknown;
  try { body = await request.json(); } catch { return { response: apiError("INVALID_JSON", "Request body must be valid JSON.", 400) } as const; }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return { response: apiError("VALIDATION_ERROR", "Request validation failed.", 400, parsed.error.flatten()) } as const;
  return { data: parsed.data } as const;
}

export async function withRunSession<T>(paramsPromise: Promise<{ organizationId: string; runId: string }>, work: (actorId: string, organizationId: string, runId: string) => Promise<T>, status = 200) {
  const session = await getApiSession();
  if (!session) return unauthenticatedResponse();
  const { organizationId, runId } = await paramsPromise;
  if (![organizationId, runId].every((id) => resourceIdSchema.safeParse(id).success)) return apiError("VALIDATION_ERROR", "Resource ID is invalid.", 400);
  try { return apiSuccess(await work(session.user.id, organizationId, runId), status); }
  catch (error) { return apiErrorFrom(error); }
}

export async function withResourceSession<T>(paramsPromise: Promise<{ organizationId: string; resourceId: string }>, work: (actorId: string, organizationId: string, resourceId: string) => Promise<T>, status = 200) {
  const session = await getApiSession();
  if (!session) return unauthenticatedResponse();
  const { organizationId, resourceId } = await paramsPromise;
  if (![organizationId, resourceId].every((id) => resourceIdSchema.safeParse(id).success)) return apiError("VALIDATION_ERROR", "Resource ID is invalid.", 400);
  try { return apiSuccess(await work(session.user.id, organizationId, resourceId), status); }
  catch (error) { return apiErrorFrom(error); }
}

export function queryObject(request: Request) { return Object.fromEntries(new URL(request.url).searchParams.entries()); }
export function validationResponse(error: z.ZodError) { return apiError("VALIDATION_ERROR", "Query validation failed.", 400, error.flatten()); }
