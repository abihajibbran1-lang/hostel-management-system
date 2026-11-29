import type { NextRequest } from "next/server";
import { verifyActiveIdentity } from "../../../../business/modules/auth/active-authentication.ts";
import { AUTH_COOKIE_NAME } from "../../../../business/modules/auth/auth-cookie.ts";
import { apiAuthenticationFailed, apiInternalError } from "../../../../shared/api/response.ts";
import { lostFoundRequest } from "../lost-found-handlers.ts";

async function collection(request: NextRequest, operation: "search" | "create") {
  // Authenticate before reading the original multipart stream without middleware cloning it.
  try {
    const identity = await verifyActiveIdentity(request.cookies.get(AUTH_COOKIE_NAME)?.value);
    if (!identity) return apiAuthenticationFailed();
    return lostFoundRequest(request, operation, { identity });
  } catch (error) {
    return apiInternalError(error);
  }
}

export function GET(request: NextRequest) {
  return collection(request, "search");
}

export function POST(request: NextRequest) {
  return collection(request, "create");
}
