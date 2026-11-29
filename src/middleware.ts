import { NextResponse, type NextRequest } from "next/server.js";

import { AUTH_COOKIE_NAME } from "./business/modules/auth/auth-cookie.ts";
import type { AuthenticatedIdentity } from "./business/modules/auth/jwt-service.ts";
import { verifyActiveIdentity, type AuthenticationDependencies } from "./business/modules/auth/active-authentication.ts";
import { apiAuthenticationFailed, apiInternalError } from "./shared/api/response.ts";

const PUBLIC_API_PATHS = new Set(["/api/auth/login", "/api/auth/logout"]);
const AUTHENTICATED_USER_ID_HEADER = "x-auth-user-id";
const AUTHENTICATED_ROLE_HEADER = "x-auth-role";

function getAuthenticatedRequestHeaders(request: NextRequest, identity: AuthenticatedIdentity) {
  const headers = new Headers(request.headers);

  headers.set(AUTHENTICATED_USER_ID_HEADER, identity.userId);
  headers.set(AUTHENTICATED_ROLE_HEADER, identity.role);

  return headers;
}

export function createAuthMiddleware(dependencies?: AuthenticationDependencies) {
  return async function authenticate(request: NextRequest) {
    const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;

    if (!token) {
      return apiAuthenticationFailed();
    }

    try {
      const identity = await verifyActiveIdentity(token, dependencies);
      if (!identity) {
        return apiAuthenticationFailed();
      }

      return NextResponse.next({
        request: {
          headers: getAuthenticatedRequestHeaders(request, identity),
        },
      });
    } catch (error) {
      return apiInternalError(error);
    }
  };
}

export async function middleware(request: NextRequest) {
  if (PUBLIC_API_PATHS.has(request.nextUrl.pathname)) {
    return NextResponse.next();
  }

  return createAuthMiddleware()(request);
}

export const config = {
  // The Lost & Found collection uses the same identity verifier on the original upload stream.
  matcher: ["/api/((?!lost-found/items/?$).*)"],
  runtime: "nodejs",
};
