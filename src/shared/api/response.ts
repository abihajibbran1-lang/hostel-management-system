import { NextResponse } from "next/server.js";
import { ZodError } from "zod";

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "AUTHENTICATION_FAILED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "INTERNAL_ERROR";

export type ApiError = {
  error: {
    code: ApiErrorCode;
    message: string;
    details?: Array<{ path: string; message: string }>;
  };
};

export function apiSuccess<T>(data: T, status = 200) {
  return NextResponse.json({ data }, { status });
}

export function apiValidationError(error: ZodError) {
  const body: ApiError = {
    error: {
      code: "VALIDATION_ERROR",
      message: "Request validation failed.",
      details: error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    },
  };

  return NextResponse.json(body, { status: 400 });
}

export function apiAuthenticationFailed() {
  const body: ApiError = {
    error: {
      code: "AUTHENTICATION_FAILED",
      message: "Authentication failed.",
    },
  };

  return NextResponse.json(body, { status: 401 });
}

export function apiForbidden() {
  const body: ApiError = {
    error: {
      code: "FORBIDDEN",
      message: "Request is not allowed.",
    },
  };

  return NextResponse.json(body, { status: 403 });
}

export function apiNotFound() {
  const body: ApiError = {
    error: {
      code: "NOT_FOUND",
      message: "Resource not found.",
    },
  };

  return NextResponse.json(body, { status: 404 });
}

export function apiInternalError(error?: unknown) {
  // Keep failure diagnostics useful without logging SQL arguments, tokens,
  // connection strings or other sensitive error-message/stack contents.
  const record = typeof error === "object" && error !== null
    ? error as { code?: unknown; errorCode?: unknown } : {};
  const candidate = record.code ?? record.errorCode;
  const code = typeof candidate === "string" && /^(?:P\d{4}|E[A-Z_]+)$/.test(candidate)
    ? candidate : undefined;
  const type = error instanceof Error ? error.constructor.name : "UnknownError";
  console.error("Unexpected API failure", { type, code });
  const body: ApiError = {
    error: {
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred.",
    },
  };

  return NextResponse.json(body, { status: 500 });
}
