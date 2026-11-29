import { NextResponse } from "next/server.js";
import type { AuthenticatedIdentity } from "../../../business/modules/auth/jwt-service.ts";
import { ZodError } from "zod";
import { imageLimits, PhotoStorageUnavailable, reportInput, reportQuery, reportedItemId } from "../../../business/modules/lost-found/lost-found-contract.ts";
import { inputError, validatePhotos } from "../../../business/modules/lost-found/lost-found-images.ts";
import { createLostFoundService } from "../../../business/modules/lost-found/lost-found-service.ts";
import { apiAuthenticationFailed, apiForbidden, apiInternalError, apiNotFound, apiSuccess, apiValidationError } from "../../../shared/api/response.ts";
import { getVerifiedAuthenticatedUserId } from "../../../shared/auth/authenticated-request.ts";
import { validateRequestOrigin } from "../../../shared/security/origin-validation.ts";

const maxRequestBytes = imageLimits.count * imageLimits.bytes + 64 * 1024;

async function parseReportForm(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (!request.body || !/^multipart\/form-data;/i.test(contentType)) {
    throw inputError("report", "Submit the report as a multipart form.");
  }
  if (Number(request.headers.get("content-length")) > maxRequestBytes) {
    throw inputError("photos", "The report exceeds the total upload limit.");
  }
  let received = 0;
  const limited = request.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, stream) {
      received += chunk.byteLength;
      if (received > maxRequestBytes) {
        stream.error(inputError("photos", "The report exceeds the total upload limit."));
        return;
      }
      stream.enqueue(chunk);
    },
  }));
  let form: FormData;
  try {
    form = await new Response(limited, { headers: { "content-type": contentType } }).formData();
  } catch (error) {
    if (error instanceof ZodError) throw error;
    throw inputError("report", "The report form could not be read.");
  }

  const entries = Array.from(form.entries()).filter(([key]) => key !== "photos");
  if (new Set(entries.map(([key]) => key)).size !== entries.length) {
    throw inputError("report", "Send each report field once.");
  }
  return {
    input: reportInput().parse(Object.fromEntries(entries)),
    photos: await validatePhotos(form.getAll("photos")),
  };
}

type Operation = "create" | "search" | "detail" | "image";

export async function lostFoundRequest(
  request: Request, operation: Operation, options?: { id?: string; imageId?: string; identity?: AuthenticatedIdentity },
) {
  const studentId = options?.identity?.userId ?? getVerifiedAuthenticatedUserId(request);
  if (!studentId) return apiAuthenticationFailed();
  if ((options?.identity?.role ?? request.headers.get("x-auth-role")) !== "STUDENT") return apiForbidden();
  if (operation === "create" && validateRequestOrigin(request) !== "same-origin") return apiForbidden();

  const service = createLostFoundService();
  try {
    if (operation === "create") {
      const { input, photos } = await parseReportForm(request);
      return apiSuccess({ item: await service.create(studentId, input, photos) }, 201);
    }
    if (operation === "search") {
      const filters = reportQuery.parse(Object.fromEntries(new URL(request.url).searchParams));
      return apiSuccess(await service.search(filters));
    }
    const id = reportedItemId.parse(options?.id);
    if (operation === "detail") {
      const item = await service.getForStudent(id, studentId);
      const response = item ? apiSuccess({ item }) : apiNotFound();
      response.headers.set("Cache-Control", "private, no-store");
      return response;
    }
    const imageId = reportedItemId.parse(options?.imageId);
    const url = await service.photoUrl(id, imageId);
    if (!url) return apiNotFound();
    const response = apiSuccess({ url });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    if (error instanceof ZodError) return apiValidationError(error);
    if (error instanceof PhotoStorageUnavailable) {
      return NextResponse.json({
        error: { code: "STORAGE_UNAVAILABLE", message: "Photo storage is unavailable. Try again later or submit without photos." },
      }, { status: 503 });
    }
    return apiInternalError(error);
  }
}
