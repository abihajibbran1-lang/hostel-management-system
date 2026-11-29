import { NextResponse } from "next/server.js";
import { ClaimError, claimInput, claimListQuery, claimReview } from "../../../business/modules/lost-found/claim-contract.ts";
import { claimList, requireLostFoundWarden, submitClaim, updateClaim } from "../../../business/modules/lost-found/claim-service.ts";
import { reportedItemId } from "../../../business/modules/lost-found/lost-found-contract.ts";
import { apiAuthenticationFailed, apiForbidden, apiInternalError, apiNotFound, apiSuccess, apiValidationError } from "../../../shared/api/response.ts";
import { getVerifiedAuthenticatedUserId } from "../../../shared/auth/authenticated-request.ts";
import { validateRequestOrigin } from "../../../shared/security/origin-validation.ts";
import { parseJsonBody } from "../../../shared/validation/parse-request.ts";

type Operation = "mine" | "warden" | "submit" | "review" | "handover";

function privateResponse<T>(data: T, status = 200) {
  const response = apiSuccess(data, status);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function claimRequest(request: Request, operation: Operation, id?: string) {
  const userId = getVerifiedAuthenticatedUserId(request);
  if (!userId) return apiAuthenticationFailed();
  const role = operation === "mine" || operation === "submit" ? "STUDENT" : "WARDEN";
  if (request.headers.get("x-auth-role") !== role) return apiForbidden();
  if (request.method !== "GET" && validateRequestOrigin(request) !== "same-origin") return apiForbidden();
  const actor = { userId, role } as const;

  try {
    if (role === "WARDEN") requireLostFoundWarden(actor);
    if (operation === "mine" || operation === "warden") {
      const query = claimListQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams));
      return query.success ? privateResponse(await claimList(actor, operation, query.data)) : apiValidationError(query.error);
    }
    const parsedId = reportedItemId.safeParse(id);
    if (!parsedId.success) return apiValidationError(parsedId.error);
    if (operation === "submit") {
      const input = await parseJsonBody(request, claimInput);
      if (!input.success) return apiValidationError(input.error);
      const { claim, created } = await submitClaim(actor, parsedId.data, input.data.description);
      return privateResponse({ claim }, created ? 201 : 200);
    }
    if (operation === "review") {
      const input = await parseJsonBody(request, claimReview);
      return input.success
        ? privateResponse({ claim: await updateClaim(actor, parsedId.data, input.data.decision) })
        : apiValidationError(input.error);
    }
    return privateResponse({ claim: await updateClaim(actor, parsedId.data, "HANDOVER") });
  } catch (error) {
    if (!(error instanceof ClaimError)) return apiInternalError(error);
    if (error.kind === "not-found") return apiNotFound();
    if (error.kind === "forbidden") return apiForbidden();
    return NextResponse.json({ error: { code: "CONFLICT", message: error.message } }, { status: 409 });
  }
}
