import assert from "node:assert/strict";
import test from "node:test";
import { canBookDate, laundryBookingInput, laundryDateRange, laundryGrid, laundrySlotQuery } from "../src/business/modules/laundry/laundry-contract.ts";
import { laundryRequest } from "../src/app/api/laundry/laundry-handlers.ts";

const id = "10000000-0000-4000-8000-000000000001";

test("laundry uses the Karachi calendar and the inclusive seven-day booking horizon", () => {
  const now = new Date("2026-12-31T19:00:00.000Z");
  assert.deepEqual(laundryDateRange(now), { today: "2027-01-01", through: "2027-01-07" });
  assert.ok(!canBookDate("2026-12-31", now));
  assert.ok(canBookDate("2027-01-01", now));
  assert.ok(canBookDate("2027-01-07", now));
  assert.ok(!canBookDate("2027-01-08", now));
});

test("laundry provides 12 fixed non-overlapping hourly slots from 08:00 to 20:00 Karachi", () => {
  const grid = laundryGrid("2026-11-28");
  assert.equal(grid.length, 12);
  assert.equal(grid[0].startAt.toISOString(), "2026-11-28T03:00:00.000Z");
  assert.equal(grid.at(-1)?.endAt.toISOString(), "2026-11-28T15:00:00.000Z");
  grid.forEach(({ startAt, endAt }, index) => {
    assert.equal(endAt.getTime() - startAt.getTime(), 3_600_000);
    if (index) assert.deepEqual(startAt, grid[index - 1].endAt);
  });
});

test("laundry requests reject bad dates, client-supplied owners, wrong roles and cross-origin writes", async () => {
  assert.ok(!laundrySlotQuery.safeParse({ machineId: id, date: "2026-02-29" }).success);
  assert.ok(!laundryBookingInput.safeParse({ slotId: id, userId: id }).success);
  const url = "http://localhost/api/laundry/reservations";
  assert.equal((await laundryRequest(new Request(url), "mine")).status, 401);
  assert.equal((await laundryRequest(new Request(url, { headers: { "x-auth-user-id": id, "x-auth-role": "WARDEN" } }), "mine")).status, 403);
  assert.equal((await laundryRequest(new Request(url, {
    method: "POST", headers: { "x-auth-user-id": id, "x-auth-role": "STUDENT", origin: "https://elsewhere.example" },
  }), "reserve")).status, 403);
});
