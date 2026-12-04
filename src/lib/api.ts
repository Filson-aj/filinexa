import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";

export function apiSuccess<T>(data: T, status = 200) {
  const jsonSafe = JSON.parse(JSON.stringify(data, (_key, value: unknown) => typeof value === "bigint" ? value.toString() : value));
  return NextResponse.json({ data: jsonSafe, error: null }, { status });
}
export function apiError(code: string, message: string, status: number, details?: unknown) {
  return NextResponse.json({ data: null, error: { code, message, ...(details ? { details } : {}) } }, { status });
}
export function validationError(error: ZodError) {
  return apiError("VALIDATION_ERROR", "Request validation failed.", 400, error.flatten());
}

export function apiErrorFrom(error: unknown) {
  if (error instanceof ZodError) return validationError(error);
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return apiError("CONFLICT", "A record with these details already exists.", 409);
  }
  if (error instanceof Error && "status" in error && typeof error.status === "number" && "code" in error) {
    return apiError(String(error.code), error.message, error.status);
  }
  console.error("Unhandled API error", error);
  return apiError("INTERNAL_ERROR", "An unexpected error occurred.", 500);
}
