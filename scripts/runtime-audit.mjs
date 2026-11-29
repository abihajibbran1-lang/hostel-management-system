// Opt-in integration checks. Never defaults to DATABASE_URL or reads .env.
// Apply the existing migrations to an empty disposable localhost hms_audit DB first.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, cpSync, copyFileSync, mkdirSync, symlinkSync, appendFileSync, writeFileSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";
import sharp from "sharp";

const database = process.env.RUNTIME_AUDIT_DATABASE_URL;
if (!database) throw new Error("Set RUNTIME_AUDIT_DATABASE_URL explicitly; .env and DATABASE_URL are not used.");
const address = new URL(database);
if (!["localhost", "127.0.0.1", "[::1]"].includes(address.hostname) || !address.pathname.startsWith("/hms_audit")) {
  throw new Error("Audit writes require a disposable localhost database named hms_audit*.");
}
const repo = resolve(import.meta.dirname, "..");
const directory = mkdtempSync(join(tmpdir(), "hms-runtime-audit-"));
const snapshot = join(directory, "app");
mkdirSync(snapshot);
cpSync(join(repo, "src"), join(snapshot, "src"), { recursive: true });
for (const file of ["package.json", "package-lock.json", "tsconfig.json", "next.config.ts", "next-env.d.ts", "eslint.config.mjs", "tailwind.config.ts", "postcss.config.mjs"]) {
  copyFileSync(join(repo, file), join(snapshot, file));
}
symlinkSync(join(repo, "node_modules"), join(snapshot, "node_modules"), process.platform === "win32" ? "junction" : "dir");
process.env.DATABASE_URL = database;
const prisma = new PrismaClient({ datasources: { db: { url: database } } });
const password = `Audit-${randomUUID()}`;
const prefix = randomUUID().slice(0, 8);
const roles = { manager: "MANAGER", warden: "WARDEN", otherWarden: "WARDEN", kitchen: "KITCHEN_STAFF", s1: "STUDENT", s2: "STUDENT", outsider: "STUDENT", inactive: "STUDENT" };
const accounts = Object.fromEntries(Object.entries(roles).map(([name, role]) => [name, { id: randomUUID(), email: `${name}-${prefix}@example.invalid`, role }]));
const sessions = {}, results = [], calls = [];
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const now = new Date();
const day = (offset = 0) => new Date(now.getTime() + offset * 86400000 + 5 * 3600000).toISOString().slice(0, 10);
const future = (hours) => new Date(Date.now() + hours * 3600000).toISOString();
const objects = new Map();
let storageFailure = false, server, base;
const storage = createServer(async (request, response) => {
  const url = new URL(request.url, "http://localhost");
  const json = (value, status = 200) => { response.writeHead(status, { "content-type": "application/json" }); response.end(JSON.stringify(value)); };
  if (storageFailure) return json({ error: "Synthetic provider outage" }, 503);
  const chunks = []; for await (const chunk of request) chunks.push(chunk);
  const bytes = Buffer.concat(chunks);
  if (url.pathname.startsWith("/storage/v1/bucket/")) return json({ public: false });
  if (url.pathname.startsWith("/storage/v1/object/sign/")) {
    const key = url.pathname.slice("/storage/v1/object/sign/".length);
    if (request.method === "POST") { assert.equal(JSON.parse(bytes).expiresIn, 900); return json({ signedURL: `/object/sign/${key}?token=synthetic` }); }
    response.writeHead(objects.has(key) ? 200 : 404, { "content-type": "image/png" }); return response.end(objects.get(key));
  }
  const key = url.pathname.slice("/storage/v1/object/".length);
  if (request.method === "POST") { objects.set(key, bytes); return json({ Key: key }); }
  if (request.method === "DELETE") { for (const p of JSON.parse(bytes).prefixes) objects.delete(`${key}/${p}`); return json([]); }
  return json({ error: "Not found" }, 404);
});
async function api(actor, method, path, body, expected = 200, extra = {}) {
  const multipart = body instanceof FormData;
  const response = await fetch(base + path, {
    method, headers: { ...(sessions[actor] ? { cookie: sessions[actor] } : {}),
      ...(method !== "GET" ? { origin: base } : {}),
      ...(body !== undefined && !multipart ? { "content-type": "application/json" } : {}), ...extra },
    ...(body === undefined ? {} : { body: multipart ? body : JSON.stringify(body) }), signal: AbortSignal.timeout(90000),
  });
  const text = await response.text(); let parsed; try { parsed = JSON.parse(text); } catch { parsed = { text: text.slice(0, 200) }; }
  calls.push({ actor, method, path, status: response.status });
  assert.ok((Array.isArray(expected) ? expected : [expected]).includes(response.status), `${actor} ${method} ${path}: ${response.status} ${JSON.stringify(parsed).slice(0, 350)}`);
  return parsed.data;
}
async function step(name, run) {
  try { await run(); results.push({ name, status: "passed" }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: "failed", error: error.message }); console.log(`FAIL ${name}: ${error.message.slice(0, 500)}`); }
  writeFileSync(join(directory, "progress.json"), JSON.stringify({ results, calls }, null, 2));
}
const complaintInput = { category: "Water", roomNumber: "A-1", description: "Synthetic leaking tap", urgencyFlag: false };
const missing = randomUUID();
let house, otherHouse, room, otherRoom, schedule, complaint, duty, reviewDuty, reminderDuty, menu, mealDate, ticket, allocation, report, claim;

try {
  const hash = await bcrypt.hash(password, 10);
  await prisma.user.createMany({ data: Object.entries(accounts).map(([name, user]) => ({ ...user, fullName: `Audit ${name}`, passwordHash: hash, isActive: name !== "inactive" })) });
  process.env.COMPLAINT_ESCALATION_MANAGER_ID = accounts.manager.id;
  process.env.COMPLAINT_INTAKE_WARDEN_ID = accounts.warden.id;
  process.env.MEAL_INTAKE_WARDEN_ID = accounts.warden.id;
  process.env.LOST_FOUND_WARDEN_ID = accounts.warden.id;
  await new Promise((done) => storage.listen(0, "127.0.0.1", done));
  const env = { ...process.env, DATABASE_URL: database, JWT_SECRET: `audit-only-${randomUUID()}-${randomUUID()}`,
    SUPABASE_URL: `http://127.0.0.1:${storage.address().port}`, SUPABASE_STORAGE_SERVICE_ROLE_KEY: "audit-local-storage-only", SUPABASE_LOST_FOUND_BUCKET: "audit-private" };
  base = "http://localhost:3108";
  server = spawn(process.execPath, [join(repo, "node_modules/next/dist/bin/next"), "dev", "--hostname", "localhost", "--port", "3108"], { cwd: snapshot, env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  for (const stream of [server.stdout, server.stderr]) stream.on("data", (chunk) => appendFileSync(join(directory, "server.log"), chunk));
  let ready = false;
  for (let i = 0; i < 180; i++) { try { const response = await fetch(base + "/login", { signal: AbortSignal.timeout(1000) }); if (response.ok) { ready = true; break; } } catch {} await sleep(500); }
  assert.ok(ready, "Isolated Next server did not become ready");
  console.log(`Isolated audit artifacts: ${directory}`);

  await step("authentication: real cookies, invalid/inactive login, Origin and role guards", async () => {
    for (const [name, user] of Object.entries(accounts).filter(([name]) => name !== "inactive")) {
      const response = await fetch(base + "/api/auth/login", { method: "POST", headers: { origin: base, "content-type": "application/json" }, body: JSON.stringify({ email: user.email, password }) });
      assert.equal(response.status, 200); const cookie = response.headers.get("set-cookie"); assert.match(cookie, /HttpOnly/i); sessions[name] = cookie.split(";")[0];
    }
    await api(null, "POST", "/api/auth/login", { email: accounts.inactive.email, password }, 401);
    await api(null, "POST", "/api/auth/login", { email: accounts.s1.email, password: "incorrect-password" }, 401);
    await api(null, "GET", "/api/room-management", undefined, 401);
    await api("s1", "GET", "/api/room-management", undefined, 403);
    await api("manager", "POST", "/api/room-management", { action: "createHouse", name: "forbidden" }, 403, { origin: "https://cross-origin.invalid" });
  });
  await step("room provisioning, verification, role/house boundaries", async () => {
    await api("manager", "POST", "/api/room-management", { action: "createHouse", name: `Audit A ${prefix}` });
    await api("manager", "POST", "/api/room-management", { action: "createHouse", name: `Audit B ${prefix}` });
    let directory = await api("manager", "GET", "/api/room-management"); house = directory.houses.find(h => h.name === `Audit A ${prefix}`); otherHouse = directory.houses.find(h => h.name === `Audit B ${prefix}`);
    await api("manager", "POST", "/api/room-management", { action: "createRoom", houseId: house.id, roomNumber: `A-${prefix}`, capacity: 3 });
    await api("manager", "POST", "/api/room-management", { action: "createRoom", houseId: otherHouse.id, roomNumber: `B-${prefix}`, capacity: 2 });
    directory = await api("manager", "GET", "/api/room-management"); room = directory.houses.find(h => h.id === house.id).rooms[0]; otherRoom = directory.houses.find(h => h.id === otherHouse.id).rooms[0];
    await api("manager", "POST", "/api/room-management", { action: "assignWarden", houseId: house.id, userId: accounts.warden.id, primary: true });
    await api("manager", "POST", "/api/room-management", { action: "assignWarden", houseId: otherHouse.id, userId: accounts.otherWarden.id, primary: true });
    for (const student of ["s1", "s2"]) await api("manager", "POST", "/api/room-management", { action: "placeStudent", userId: accounts[student].id, roomId: room.id });
    directory = await api("warden", "GET", "/api/room-management");
    for (const membership of directory.memberships.filter(m => [accounts.s1.id, accounts.s2.id].includes(m.userId))) await api("warden", "POST", "/api/room-management", { action: "verifyMembership", userId: membership.userId, membershipId: membership.id });
    const scoped = await api("otherWarden", "GET", "/api/room-management"); assert.ok(!scoped.houses.some(h => h.id === house.id));
    await api("otherWarden", "POST", "/api/room-management", { action: "placeStudent", userId: accounts.s1.id, roomId: room.id }, 403);
  });
  await step("schedule create/read/update, timezone, cross-student privacy and invalid intervals", async () => {
    schedule = (await api("s1", "POST", "/api/schedules", { title: "Audit activity", description: null, startAt: future(2), endAt: future(3) }, 201)).schedule;
    assert.equal((await api("s1", "GET", `/api/schedules/${schedule.id}`)).schedule.id, schedule.id);
    await api("s2", "GET", `/api/schedules/${schedule.id}`, undefined, 404);
    await api("s2", "PATCH", `/api/schedules/${schedule.id}`, { title: "not allowed" }, 404);
    const updated = await api("s1", "PATCH", `/api/schedules/${schedule.id}`, { title: "Edited audit activity", description: "Updated" }); assert.equal(updated.schedule.title, "Edited audit activity");
    await api("s1", "GET", `/api/schedules?date=${day()}`);
    await api("s1", "POST", "/api/schedules", { title: "bad", startAt: future(3), endAt: future(2) }, 400);
    await api("s1", "GET", "/api/schedules/not-a-uuid", undefined, 400);
  });
  await step("complaints: submit, filtered/cursor lists, urgency/start/resolve, linked recurrence/disagreement, escalation", async () => {
    complaint = (await api("s1", "POST", "/api/complaints", complaintInput, 201)).complaint;
    await api("s2", "GET", `/api/complaints/${complaint.id}`, undefined, 404);
    await api("otherWarden", "GET", `/api/warden/complaints/${complaint.id}`, undefined, 404);
    for (const urgency of ["true", "false"]) await api("warden", "GET", `/api/warden/complaints?queue=house&urgencyFlag=${urgency}&limit=1`);
    await api("warden", "GET", "/api/warden/complaints?queue=intake");
    await api("warden", "PATCH", `/api/warden/complaints/${complaint.id}/urgency`, { urgencyFlag: true, reason: "Verified urgency" });
    await api("warden", "POST", `/api/warden/complaints/${complaint.id}/start`);
    await api("warden", "POST", `/api/warden/complaints/${complaint.id}/resolve`, { outcome: "Tap repaired" });
    assert.equal((await api("s1", "GET", `/api/complaints/${complaint.id}`)).complaint.outcome, "Tap repaired");
    const recurrence = await api("s1", "POST", `/api/complaints/${complaint.id}/follow-ups`, { ...complaintInput, kind: "recurrence" }, 201); assert.equal(recurrence.complaint.originalComplaintId, complaint.id);
    const disagreement = await api("s1", "POST", `/api/complaints/${complaint.id}/follow-ups`, { ...complaintInput, kind: "disagreement", reason: "Issue remains" }, 201);
    await api("s1", "POST", `/api/complaints/${disagreement.complaint.id}/escalate`);
    const queue = await api("manager", "GET", "/api/manager/complaints"); assert.ok(queue.complaints.some(c => c.id === disagreement.complaint.id));
    await api("manager", "GET", `/api/manager/complaints/${disagreement.complaint.id}`);
    assert.equal((await api("s1", "GET", `/api/complaints/${complaint.id}`)).complaint.status, "Resolved");
    await api("warden", "POST", `/api/warden/complaints/${complaint.id}/start`, undefined, 400);
  });
  const distribution = () => ({ title: "Shared audit duty", description: "Clean the shared desk", dueAt: future(48), acceptanceDeadline: future(6), assignees: [accounts.s1.id, accounts.s2.id] });
  await step("responsibilities: propose/distribute/accept, participant privacy, assistance, completion and reopening", async () => {
    duty = await api("s1", "POST", "/api/responsibilities", { action: "propose", title: "Shared audit duty", description: "Clean the shared desk", dueAt: future(48) }, 201);
    await api("warden", "PATCH", `/api/responsibilities/${duty.id}`, { action: "distribute", ...distribution() });
    await api("outsider", "GET", `/api/responsibilities/${duty.id}`, undefined, 404);
    for (const s of ["s1", "s2"]) await api(s, "PATCH", `/api/responsibilities/${duty.id}`, { action: "accept" });
    const view = (await api("s1", "GET", `/api/responsibilities/${duty.id}`)).duty; assert.equal(view.assignments.length, 1); assert.equal(view.assignments[0].studentUserId, accounts.s1.id);
    await api("s1", "PATCH", `/api/responsibilities/${duty.id}`, { action: "assistance" });
    await api("s2", "PATCH", `/api/responsibilities/${duty.id}`, { action: "assistance" });
    assert.equal(await prisma.assistanceRequest.count({ where: { responsibilityId: duty.id } }), 1);
    await api("warden", "GET", "/api/warden/responsibility-assistance"); await api("s1", "GET", "/api/warden/responsibility-assistance", undefined, 403);
    for (const s of ["s1", "s2"]) await api(s, "PATCH", `/api/responsibilities/${duty.id}`, { action: "complete" });
    assert.equal((await api("s1", "GET", `/api/responsibilities/${duty.id}`)).duty.status, "COMPLETED");
    await api("s1", "PATCH", `/api/responsibilities/${duty.id}`, { action: "requestReview", kind: "reopen", note: "Needs another pass" });
    const review = (await api("warden", "GET", `/api/responsibilities/${duty.id}`)).duty.reviews.find(r => r.kind === "reopen");
    await api("warden", "PATCH", `/api/responsibilities/${duty.id}`, { action: "review", reviewId: review.id, approve: true });
  });
  await step("responsibilities: fairness, withdrawal, redistribution, rejection, copy edit and cancellation", async () => {
    reviewDuty = await api("warden", "POST", "/api/responsibilities", { action: "create", roomId: room.id, ...distribution() }, 201);
    await api("s1", "PATCH", `/api/responsibilities/${reviewDuty.id}`, { action: "accept" });
    await api("s1", "PATCH", `/api/responsibilities/${reviewDuty.id}`, { action: "requestReview", kind: "fairness", note: "Please review the distribution" });
    const fairness = (await api("warden", "GET", `/api/responsibilities/${reviewDuty.id}`)).duty.reviews.find(r => r.kind === "fairness");
    await api("warden", "PATCH", `/api/responsibilities/${reviewDuty.id}`, { action: "review", reviewId: fairness.id, approve: false });
    await api("s2", "PATCH", `/api/responsibilities/${reviewDuty.id}`, { action: "reject" });
    await api("s1", "PATCH", `/api/responsibilities/${reviewDuty.id}`, { action: "requestReview", kind: "withdraw", note: "Need reassignment" });
    const review = (await api("warden", "GET", `/api/responsibilities/${reviewDuty.id}`)).duty.reviews.find(r => r.kind === "withdraw");
    await api("warden", "PATCH", `/api/responsibilities/${reviewDuty.id}`, { action: "review", reviewId: review.id, approve: true });
    await api("warden", "PATCH", `/api/responsibilities/${reviewDuty.id}`, { action: "distribute", ...distribution() });
    await api("warden", "PATCH", `/api/responsibilities/${reviewDuty.id}`, { action: "copyEdit", title: "Corrected wording", description: "Clean the shared desk" });
    await api("warden", "PATCH", `/api/responsibilities/${reviewDuty.id}`, { action: "cancel" });
  });
  await step("menus: draft isolation, 21-slot publishing, stable identifiers and malformed/missing records", async () => {
    const last = await prisma.weeklyMenu.findFirst({ orderBy: { weekStartDate: "desc" } });
    const d = new Date(last ? Math.max(+last.weekStartDate + 7 * 86400000, Date.now() + 7 * 86400000) : Date.now() + 7 * 86400000);
    d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
    const weekStart = d.toISOString().slice(0, 10); mealDate = weekStart;
    menu = (await api("kitchen", "POST", "/api/meals/menus", { weekStart }, 201)).menu;
    assert.equal((await api("s1", "GET", `/api/meals/menu?date=${mealDate}`)).items.length, 0);
    await api("kitchen", "POST", `/api/meals/menus/${menu.id}/publish`, undefined, 400);
    const items = Array.from({ length: 7 }, (_, i) => ["BREAKFAST", "LUNCH", "DINNER"].map(mealType => ({ date: new Date(d.getTime() + i * 86400000).toISOString().slice(0, 10), mealType, name: `Original ${mealType}`, description: null }))).flat();
    menu = (await api("kitchen", "PATCH", `/api/meals/menus/${menu.id}`, { items })).menu;
    await api("kitchen", "POST", `/api/meals/menus/${menu.id}/publish`);
    assert.equal((await api("s1", "GET", `/api/meals/menu?date=${mealDate}`)).items.length, 3);
    await api("kitchen", "PATCH", `/api/meals/menus/${missing}`, { items: [items[0]] }, 404);
  });
  await step("meals: approvals, reservation retries, notices, staff queues, collection windows and immutable snapshots", async () => {
    const slot = { date: mealDate, mealType: "BREAKFAST" };
    await api("warden", "POST", "/api/warden/meal-approvals", { ...slot, studentId: accounts.s1.id });
    await api("otherWarden", "POST", "/api/warden/meal-approvals", { ...slot, studentId: accounts.s1.id }, 403);
    ticket = (await api("s1", "POST", "/api/meals/reservations", slot)).ticket;
    assert.equal((await api("s1", "POST", "/api/meals/reservations", slot)).ticket.id, ticket.id);
    const notice = { ...slot, explanation: "University lab session", reservationId: ticket.id, requestId: randomUUID() };
    await api("s1", "POST", "/api/meals/collection-notices", notice); await api("s1", "POST", "/api/meals/collection-notices", notice);
    await api("s2", "POST", "/api/meals/collection-notices", { ...notice, requestId: randomUUID() }, 400);
    for (const [actor, url] of [["s1", "/api/meals/reservations/mine"], ["kitchen", "/api/kitchen/meal-arrangements"], ["warden", "/api/warden/meal-arrangements"]]) await api(actor, "GET", `${url}?date=${mealDate}`);
    await api("manager", "GET", "/api/manager/meal-collection-windows");
    await api("manager", "PATCH", "/api/manager/meal-collection-windows", { mealType: "BREAKFAST", opensAt: "08:30", closesAt: "09:30" });
    allocation = (await api("kitchen", "POST", "/api/kitchen/portion-logs", { ...slot, portionCount: 30, requestId: randomUUID() })).log;
    await api("warden", "POST", `/api/warden/portion-logs/${allocation.id}/audit`, { observedPortions: 25, description: "Five missing" });
    await api("warden", "POST", `/api/warden/portion-logs/${allocation.id}/audit`, { observedPortions: 25, description: "Five missing" });
    await api("warden", "POST", `/api/warden/portion-logs/${allocation.id}/audit`, { observedPortions: 30 }, 409);
    await api("kitchen", "PATCH", `/api/meals/menus/${menu.id}`, { items: [{ date: mealDate, mealType: "BREAKFAST", name: "Changed menu template" }] });
    const tickets = await api("s1", "GET", `/api/meals/reservations/mine?date=${mealDate}`); assert.equal(tickets.tickets.find(t => t.id === ticket.id).items[0].name, "Original BREAKFAST");
    const logs = await api("warden", "GET", `/api/warden/portion-logs?date=${mealDate}`); const log = logs.logs.find(l => l.id === allocation.id); assert.equal(log.name, "Original BREAKFAST"); assert.ok(log.audit.discrepancyId);
    await api("kitchen", "GET", `/api/kitchen/portion-logs?date=${mealDate}`);
  });
  await step("laundry: real independent-session booking race, cancellation, ownership and rebooking", async () => {
    const machine = await prisma.laundryMachine.create({ data: { name: `Audit ${prefix}`, location: "Test room" } });
    const machines = await api("s1", "GET", "/api/laundry/machines"); assert.ok(machines.machines.some(m => m.id === machine.id));
    const slots = await api("s1", "GET", `/api/laundry/slots?machineId=${machine.id}&date=${day(1)}`); const slot = slots.slots.find(s => s.status === "AVAILABLE");
    const race = await Promise.all(["s1", "s2"].map(async actor => { const response = await fetch(base + "/api/laundry/reservations", { method: "POST", headers: { cookie: sessions[actor], origin: base, "content-type": "application/json" }, body: JSON.stringify({ slotId: slot.id }) }); return { actor, status: response.status, body: await response.json() }; }));
    assert.deepEqual(race.map(r => r.status).sort(), [201, 409]); const winner = race.find(r => r.status === 201); const loser = winner.actor === "s1" ? "s2" : "s1";
    await api(loser, "POST", `/api/laundry/reservations/${winner.body.data.reservation.id}/cancel`, undefined, 404);
    await api(winner.actor, "POST", `/api/laundry/reservations/${winner.body.data.reservation.id}/cancel`);
    await api(loser, "POST", "/api/laundry/reservations", { slotId: slot.id }, 201);
    await api("s1", "GET", "/api/laundry/reservations/mine");
  });
  await step("Lost & Found: multipart photo, search/detail/signing, privacy, claims, competing approvals and handover", async () => {
    const form = new FormData(); for (const [key, value] of Object.entries({ itemType: "FOUND", title: `Audit bottle ${prefix}`, description: "Blue bottle", location: "Library", eventDate: day() })) form.append(key, value);
    const png = await sharp({ create: { width: 16, height: 16, channels: 3, background: "blue" } }).png().toBuffer(); form.append("photos", new Blob([png], { type: "image/png" }), "bottle.png");
    report = (await api("s1", "POST", "/api/lost-found/items", form, 201)).item;
    await api("s2", "GET", `/api/lost-found/items?search=${prefix}`); const detail = (await api("s2", "GET", `/api/lost-found/items/${report.id}`)).item; assert.ok(detail.canClaim);
    const photo = await api("s2", "GET", `/api/lost-found/items/${report.id}/images/${detail.images[0].id}`); assert.equal((await fetch(photo.url)).status, 200);
    await api("s1", "POST", `/api/lost-found/items/${report.id}/claims`, { description: "My own report" }, 403);
    claim = (await api("s2", "POST", `/api/lost-found/items/${report.id}/claims`, { description: "Initials underneath" }, 201)).claim;
    const competitor = (await api("outsider", "POST", `/api/lost-found/items/${report.id}/claims`, { description: "Competing claim" }, 201)).claim;
    const own = await api("s2", "GET", "/api/lost-found/claims/mine"); assert.ok(!JSON.stringify(own).includes("claimant"));
    await api("otherWarden", "GET", "/api/warden/lost-found/claims", undefined, 403);
    await api("warden", "GET", "/api/warden/lost-found/claims?status=PENDING");
    const approvals = await Promise.all([claim, competitor].map(c => api("warden", "POST", `/api/warden/lost-found/claims/${c.id}/review`, { decision: "APPROVED" }, [200, 409])));
    assert.equal(approvals.filter(Boolean).length, 1);
    const approvalCalls = calls.filter(c => c.path.endsWith("/review")).slice(-2);
    assert.deepEqual(approvalCalls.map(c => c.status).sort(), [200, 409]);
    claim = await prisma.lostFoundClaim.findFirstOrThrow({ where: { itemId: report.id, status: "APPROVED" } });
    assert.equal(await prisma.lostFoundClaim.count({ where: { itemId: report.id, status: "APPROVED" } }), 1);
    await api("warden", "POST", `/api/warden/lost-found/claims/${claim.id}/handover`); await api("warden", "POST", `/api/warden/lost-found/claims/${claim.id}/handover`);
    assert.equal((await api("s2", "GET", `/api/lost-found/items/${report.id}`)).item.status, "RETURNED");
    storageFailure = true; await api("s2", "GET", `/api/lost-found/items/${report.id}/images/${detail.images[0].id}`, undefined, 503); storageFailure = false;
  });
  await step("notifications: consuming-module delivery, recipient privacy, cursor paging and mark-read", async () => {
    const inbox = await api("s1", "GET", "/api/notifications?limit=1"); assert.ok(inbox.notifications.length);
    const notification = inbox.notifications[0]; await api("s2", "PATCH", `/api/notifications/${notification.id}/read`, undefined, 403); await api("s1", "PATCH", `/api/notifications/${notification.id}/read`);
    if (inbox.nextCursor) await api("s1", "GET", `/api/notifications?cursor=${encodeURIComponent(inbox.nextCursor)}&limit=1`);
    assert.equal((await prisma.notification.findUnique({ where: { id: notification.id } })).isRead, true);
  });
  await step("missing records and invalid inputs return controlled errors instead of 500", async () => {
    await api("manager", "POST", "/api/room-management", { action: "createRoom", houseId: missing, roomNumber: "Missing", capacity: 2 }, 404);
    await api("manager", "POST", "/api/room-management", { action: "placeStudent", userId: accounts.s1.id, roomId: missing }, 404);
    await api("s1", "GET", `/api/lost-found/items/${missing}`, undefined, 404);
    await api("s1", "GET", `/api/laundry/slots?machineId=${missing}&date=${day(1)}`, undefined, 404);
  });
  await step("worker: actual PostgreSQL activity/reminder/timeout/escalation jobs, deduplication, retry and lease recovery", async () => {
    const jobs = await import("../src/data/repositories/worker-job-repository.ts");
    const activities = await import("../src/business/modules/schedules/activity-reminder-service.ts");
    const duties = await import("../src/business/modules/schedules/responsibility-service.ts");
    const escalations = await import("../src/business/modules/complaints/escalation-service.ts");
    const { prisma: workerPrisma } = await import("../src/data/database/prisma.ts");
    async function execute(type, candidates, deliver, time) {
      await jobs.ensureWorkerJobs(candidates);
      for (let i = 0; i < 100; i++) {
        const job = await jobs.claimWorkerJob(type, time); if (job === null) break;
        if (job) await jobs.processWorkerJob(job, tx => deliver(tx, job, time));
      }
    }
    try {
      const time = new Date();
      await prisma.personalSchedule.update({ where: { id: schedule.id }, data: { startAt: new Date(+time + 10 * 60000), endAt: new Date(+time + 70 * 60000) } });
      const activityJobs = (await activities.findDueActivityReminders(time)).filter(j => j.targetId === schedule.id);
      assert.equal(activityJobs.length, 1);
      await execute(activities.ACTIVITY_REMINDER_JOB, activityJobs, activities.deliverActivityReminder, time);
      await execute(activities.ACTIVITY_REMINDER_JOB, activityJobs, activities.deliverActivityReminder, time);
      assert.equal(await prisma.notification.count({ where: { relatedEntityId: schedule.id, type: "schedule_activity" } }), 1);
      reminderDuty = await api("warden", "POST", "/api/responsibilities", { action: "create", roomId: room.id, ...distribution(), assignees: [accounts.s1.id] }, 201);
      await api("s1", "PATCH", `/api/responsibilities/${reminderDuty.id}`, { action: "accept" });
      const due = new Date(+time + 30 * 60000);
      await prisma.responsibility.update({ where: { id: reminderDuty.id }, data: { dueAt: due } });
      await prisma.responsibilityAssignment.updateMany({ where: { responsibilityId: reminderDuty.id }, data: { reminderEligibleAt: new Date(+time - 2 * 3600000) } });
      const parts = await prisma.responsibilityAssignment.findMany({ where: { responsibilityId: reminderDuty.id } });
      const reminderJobs = (await duties.findDueResponsibilityReminders(time)).filter(j => parts.some(p => p.id === j.targetId));
      assert.equal(reminderJobs.length, 1);
      await execute(duties.RESPONSIBILITY_REMINDER_JOB, reminderJobs, duties.deliverResponsibilityReminder, time);
      const afterDue = new Date(+due + 61 * 60000);
      const timeouts = (await duties.findDueResponsibilityTimeouts(afterDue)).filter(j => parts.some(p => p.id === j.targetId));
      assert.equal(timeouts.length, 1);
      await execute(duties.RESPONSIBILITY_TIMEOUT_JOB, timeouts, duties.confirmResponsibilityTimeout, afterDue);
      await execute(duties.RESPONSIBILITY_TIMEOUT_JOB, timeouts, duties.confirmResponsibilityTimeout, afterDue);
      assert.equal(await prisma.notification.count({ where: { relatedEntityId: reminderDuty.id, type: "responsibility_incomplete" } }), 1);
      for (const manual of [true, false]) {
        const record = (await api("s1", "POST", "/api/complaints", complaintInput, 201)).complaint;
        await prisma.complaint.update({ where: { id: record.id }, data: { submittedAt: new Date(+time - (manual ? 19 : 25) * 3600000) } });
        const candidates = (await escalations.findDueComplaintJobs(time, manual)).filter(j => j.targetId === record.id);
        assert.equal(candidates.length, 1);
        const type = manual ? escalations.COMPLAINT_ELIGIBILITY_JOB : escalations.COMPLAINT_AUTO_JOB;
        await execute(type, candidates, (tx, job, clock) => escalations.runComplaintEscalationJob(tx, job, clock, manual), time);
        if (manual) {
          assert.equal((await api("s1", "GET", `/api/complaints/${record.id}/escalation-eligibility`)).canEscalate, true);
          await api("warden", "PATCH", `/api/warden/complaints/${record.id}/urgency`, { urgencyFlag: true, reason: "New Warden activity resets unlock" });
          assert.equal((await api("s1", "GET", `/api/complaints/${record.id}/escalation-eligibility`)).canEscalate, false);
        } else assert.equal((await api("s1", "GET", `/api/complaints/${record.id}`)).complaint.status, "Escalated");
      }
      const retryType = `audit_retry_${prefix}`;
      await jobs.ensureWorkerJobs([{ jobType: retryType, targetType: "audit", targetId: missing, idempotencyKey: retryType, scheduledFor: time }]);
      let retry = await jobs.claimWorkerJob(retryType, time);
      await jobs.processWorkerJob(retry, async () => { throw new Error("Synthetic handler failure"); });
      let saved = await prisma.workerJobRun.findUnique({ where: { id: retry.id } }); assert.equal(saved.status, "PENDING"); assert.equal(saved.attemptCount, 1); assert.ok(saved.nextAttemptAt);
      retry = await jobs.claimWorkerJob(retryType, new Date(+saved.nextAttemptAt + 1));
      await prisma.workerJobRun.update({ where: { id: retry.id }, data: { lockedAt: new Date(+time - 6 * 60000) } });
      retry = await jobs.claimWorkerJob(retryType, new Date()); assert.ok(retry); assert.equal(retry.attemptCount, 3);
      await jobs.processWorkerJob(retry, async () => {}); saved = await prisma.workerJobRun.findUnique({ where: { id: retry.id } }); assert.equal(saved.status, "SUCCEEDED");
    } finally { await workerPrisma.$disconnect(); }
  });
  if (process.env.RUNTIME_AUDIT_BROWSER === "1") {
    const { runBrowserAudit } = await import("./runtime-audit-browser.mjs");
    await runBrowserAudit({ base, accounts, password, mealDate, room, directory, prisma, api, step, prefix });
  }
  await step("room transfers preserve history and flag unfinished shared assignments", async () => {
    const transferDuty = await api("warden", "POST", "/api/responsibilities", { action: "create", roomId: room.id, ...distribution() }, 201);
    await api("s2", "PATCH", `/api/responsibilities/${transferDuty.id}`, { action: "accept" });
    await api("manager", "POST", "/api/room-management", { action: "placeStudent", userId: accounts.s2.id, roomId: otherRoom.id });
    const record = await prisma.responsibility.findUniqueOrThrow({ where: { id: transferDuty.id }, include: { assignments: true } });
    assert.equal(record.needsRedistribution, true);
    assert.equal(record.assignments.find(a => a.studentUserId === accounts.s2.id).status, "WITHDRAWN");
    await api("s2", "PATCH", `/api/responsibilities/${transferDuty.id}`, { action: "complete" }, 404);
    const memberships = await prisma.roomResident.findMany({ where: { userId: accounts.s2.id }, orderBy: { assignedAt: "asc" } });
    assert.equal(memberships.length, 2); assert.ok(memberships[0].endedAt); assert.equal(memberships[1].roomId, otherRoom.id);
  });
  await step("all registered API paths reject unsupported DELETE methods without 500", async () => {
    const root = join(repo, "src", "app", "api");
    for (const entry of readdirSync(root, { recursive: true }).filter(p => /(^|[\\/])route\.ts$/.test(p))) {
      const path = "/api/" + entry.replace(/[\\/]/g, "/").replace(/\/route\.ts$/, "").replace(/\[[^\]]+\]/g, missing);
      const actor = path.startsWith("/api/warden/") ? "warden" : path.startsWith("/api/manager/") || path === "/api/room-management" ? "manager" : path.startsWith("/api/kitchen/") || path.startsWith("/api/meals/menus") ? "kitchen" : "s1";
      const source = readFileSync(join(root, entry), "utf8");
      assert.ok(!/export\s+(?:async\s+)?function\s+DELETE\b/.test(source), "Update audit if a DELETE handler is introduced");
      await api(actor, "DELETE", path, undefined, 405);
    }
    const response = await fetch(base + "/api/auth/logout", { method: "POST", headers: { cookie: sessions.outsider, origin: base } });
    assert.equal(response.status, 200); assert.match(response.headers.get("set-cookie"), /Max-Age=0/i);
  });
} finally {
  writeFileSync(join(directory, "report.json"), JSON.stringify({ results, calls, limits: "Disposable PostgreSQL and a local Storage HTTP double; no Supabase writes." }, null, 2));
  if (server?.pid) { try { if (process.platform === "win32") execFileSync("taskkill", ["/PID", String(server.pid), "/T", "/F"], { stdio: "ignore" }); else server.kill(); } catch {} }
  storage.close(); await prisma.$disconnect();
  console.log(`Audit report: ${join(directory, "report.json")}`);
}
if (results.some(r => r.status === "failed")) process.exitCode = 1;
