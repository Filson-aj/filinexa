import { NextResponse } from "next/server";
import { ZodError } from "zod";

export function apiSuccess<T>(data: T, status = 200) {
  return NextResponse.json({ data, error: null }, { status });
}
export function apiError(code: string, message: string, status: number, details?: unknown) {
  return NextResponse.json({ data: null, error: { code, message, ...(details ? { details } : {}) } }, { status });
}
export function validationError(error: ZodError) {
  return apiError("VALIDATION_ERROR", "Request validation failed.", 400, error.flatten());
}
