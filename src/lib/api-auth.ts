import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { apiError } from "@/lib/api";

export async function getApiSession() {
  return auth.api.getSession({ headers: await headers() });
}
export function unauthenticatedResponse() {
  return apiError("UNAUTHENTICATED", "Sign in to continue.", 401);
}
