import { NextResponse } from "next/server.js";
import { z } from "zod";
import { laundryBookingInput, laundryId, laundrySlotQuery } from "../../../business/modules/laundry/laundry-contract.ts";
import { cancelLaundry, LaundryError, laundryMachines, machineAvailability, reserveLaundry, studentBookings } from "../../../business/modules/laundry/laundry-service.ts";
import { apiAuthenticationFailed, apiForbidden, apiInternalError, apiNotFound, apiSuccess, apiValidationError } from "../../../shared/api/response.ts";
import { getVerifiedAuthenticatedUserId } from "../../../shared/auth/authenticated-request.ts";
import { validateRequestOrigin } from "../../../shared/security/origin-validation.ts";
import { parseJsonBody } from "../../../shared/validation/parse-request.ts";

type Operation = "machines" | "slots" | "mine" | "reserve" | "cancel";

export async function laundryRequest(request: Request, operation: Operation, id?: string) {
  const userId = getVerifiedAuthenticatedUserId(request);
  if (!userId) return apiAuthenticationFailed();
  if (request.headers.get("x-auth-role") !== "STUDENT") return apiForbidden();
  if (request.method !== "GET" && validateRequestOrigin(request) !== "same-origin") return apiForbidden();
  try {
    if (operation === "machines") return apiSuccess(await laundryMachines());
    if (operation === "mine") return apiSuccess({ reservations: await studentBookings(userId) });
    if (operation === "slots") {
      const parsed = laundrySlotQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams));
      return parsed.success ? apiSuccess({ slots: await machineAvailability(parsed.data.machineId, parsed.data.date) }) : apiValidationError(parsed.error);
    }
    if (operation === "reserve") {
      const parsed = await parseJsonBody(request, laundryBookingInput);
      return parsed.success ? apiSuccess({ reservation: await reserveLaundry(userId, parsed.data.slotId) }, 201) : apiValidationError(parsed.error);
    }
    const parsed = laundryId.safeParse(id);
    return parsed.success ? apiSuccess({ reservation: await cancelLaundry(userId, parsed.data) }) : apiValidationError(parsed.error);
  } catch (error) {
    if (!(error instanceof LaundryError)) return apiInternalError(error);
    if (error.status === 404) return apiNotFound();
    if (error.status === 409) return NextResponse.json({ error: { code: "CONFLICT", message: error.message } }, { status: 409 });
    return apiValidationError(new z.ZodError([{ code: "custom", path: [], message: error.message }]));
  }
}
