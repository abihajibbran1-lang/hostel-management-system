import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { claimRequest } from "../src/app/api/lost-found/claim-handlers.ts";
import { claimInput, claimListQuery, claimReview, isLostFoundWarden } from "../src/business/modules/lost-found/claim-contract.ts";
import { encodeReportCursor } from "../src/business/modules/lost-found/lost-found-contract.ts";

const id = randomUUID();
const origin = "https://hostel.example.test";
function request(role?: string, payload?: unknown, requestOrigin = origin, userId = id) {
  const headers: Record<string, string> = role ? { "x-auth-user-id": userId, "x-auth-role": role } : {};
  if (payload === undefined) return new Request(origin + "/api/lost-found/claims", { headers });
  return new Request(origin + "/api/lost-found/claims", {
    method: "POST", headers: { ...headers, "content-type": "application/json", origin: requestOrigin },
    body: JSON.stringify(payload),
  });
}

test("claim input validates private evidence and disallows client-supplied identity or audit fields", () => {
  assert.deepEqual(claimInput.parse({ description: "  private mark  " }), { description: "private mark" });
  for (const input of [
    { description: "   " },
    { description: "a".repeat(2001) },
    { description: "fixture", claimantUserId: id },
  ]) assert.equal(claimInput.safeParse(input).success, false);
  assert.equal(claimReview.safeParse({ decision: "PENDING" }).success, false);
  assert.equal(claimReview.safeParse({ decision: "APPROVED", reviewedBy: id }).success, false);
  assert.equal(claimListQuery.safeParse({ claimantUserId: id }).success, false);
  const time = new Date("2026-11-28T17:00:00.000Z");
  assert.deepEqual(claimListQuery.parse({ cursor: encodeReportCursor(id, time), status: "APPROVED" }), {
    cursor: { id, time: time.toISOString() }, status: "APPROVED",
  });
});

test("Lost & Found reviewer designation is explicit and does not fall back to all Wardens", () => {
  assert.equal(isLostFoundWarden(id, id.toUpperCase()), true);
  assert.equal(isLostFoundWarden(id, randomUUID()), false);
  assert.equal(isLostFoundWarden(id, ""), false);
});

test("claim endpoints reject missing identity, wrong roles, undesignated Wardens and cross-origin writes", async () => {
  assert.equal((await claimRequest(request(), "mine")).status, 401);
  assert.equal((await claimRequest(request("WARDEN"), "mine")).status, 403);
  assert.equal((await claimRequest(request("STUDENT"), "warden")).status, 403);
  const nonDesignated = process.env.LOST_FOUND_WARDEN_ID === id ? randomUUID() : id;
  assert.equal((await claimRequest(request("WARDEN", undefined, origin, nonDesignated), "warden")).status, 403);
  assert.equal((await claimRequest(request("STUDENT", { description: "fixture" }, "https://other.example.test"), "submit", id)).status, 403);
});

test("claim API rejects forged claimant data and malformed route IDs before writing", async () => {
  const response = await claimRequest(request("STUDENT", { description: "fixture", claimantUserId: id }), "submit", id);
  assert.equal(response.status, 400);
  assert.equal((await claimRequest(request("STUDENT", { description: "fixture" }), "submit", "invalid")).status, 400);
});
