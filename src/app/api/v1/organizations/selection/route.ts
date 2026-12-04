import { NextResponse } from "next/server";
import { z } from "zod";
import { resourceIdSchema } from "@/lib/validation/workforce";
import { apiError, apiErrorFrom } from "@/lib/api";
import { getApiSession, unauthenticatedResponse } from "@/lib/api-auth";
import { requireOrganizationPermission } from "@/services/organizations";

const schema = z.object({ organizationId: resourceIdSchema }).strict();
export async function POST(request: Request) {
  const session = await getApiSession(); if (!session) return unauthenticatedResponse();
  let body: unknown; try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Request body must be valid JSON.", 400); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return apiError("VALIDATION_ERROR", "Request validation failed.", 400, parsed.error.flatten());
  try {
    await requireOrganizationPermission({ userId: session.user.id, organizationId: parsed.data.organizationId, permission: "organization:read" });
    const response = NextResponse.json({ data: { organizationId: parsed.data.organizationId }, error: null });
    response.cookies.set("filinexa-active-organization", parsed.data.organizationId, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
    return response;
  } catch (error) { return apiErrorFrom(error); }
}
