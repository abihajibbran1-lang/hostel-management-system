import { writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";

export async function runWorkflows(c) {
  const { assert, db, state, directory, step, Blocked, send, evaluate, until, navigate, click, input, change, check, login, screenshot, form, region, fieldIn, selectIn, get, recordId, karachi, sleep, persist } = c;
  const { accounts: a, prefix: p, fixtureIds: ids } = state;
  const title = name => state.titles?.[name] ?? `${p} ${name}`;
  const freshTitle = name => { state.titles ??= {}; state.titles[name] = `${p} ${name} ${randomUUID().slice(0, 4)}`; persist(); };
  const need = (...keys) => { for (const key of keys) if (!ids[key]) throw new Blocked(`Prerequisite fixture ${key} unavailable`); };
  const text = value => `document.body.innerText.includes(${JSON.stringify(value)})`;
  const complaintRegion = id => `[...document.querySelectorAll('main li')].find(e=>[...e.querySelectorAll('p')].some(p=>p.textContent.trim()===${JSON.stringify(`Tracking reference: ${id}`)}))`;
  const dbUntil = async (read, timeout = 45000) => { const end = Date.now() + timeout; while (Date.now() < end) { const value = await read(); if (value) return value; await sleep(timeout > 60000 ? 5000 : 250); } throw Error("Database persistence condition timed out"); };
  const ready = () => until("![...document.querySelectorAll('main button')].some(b=>b.disabled)");
  const reload = async (path, contains) => { await navigate(path); await until(text(contains)); };
  const openDetails = async root => { await until(`!!(${root})?.querySelector('details')`); await evaluate(`(${root}).querySelector('details').open=true`); };
  const createDuty = async (name, students = [a.studentA.id, a.studentB.id]) => {
    freshTitle(name);
    need("room"); await login("warden"); await navigate("/responsibilities");
    await until("!!document.querySelector('main > details')");
    await evaluate("document.querySelector('main > details').open=true");
    await change("main > details select", ids.room); await until("!!document.querySelector('main > details input[name=title]')");
    const root = "document.querySelector('main > details')";
    await fieldIn(root, "title", title(name)); await fieldIn(root, "description", "Synthetic live E2E shared duty");
    await selectIn(root, "dueAt", karachi(new Date(Date.now() + 48 * 3600000)));
    await selectIn(root, "acceptanceDeadline", karachi(new Date(Date.now() + 6 * 3600000)));
    for (const id of students) await check(`main > details input[name=assignees][value="${id}"]`);
    await click("Save distribution", root);
    const record = await dbUntil(() => db.responsibility.findFirst({ where: { title: title(name), roomId: ids.room } }));
    await until(`!!(${region(title(name))})`); return record;
  };
  const dutyAction = async (actor, name, button) => {
    await login(actor); await navigate("/responsibilities"); await click(button, region(title(name))); await ready();
  };
  const complaintForm = async (label, options = {}) => {
    await login("studentA"); await navigate("/complaints");
    await change("#complaint-category", "Water"); await input("#complaint-room", `${p}-${label}`.slice(0, 30)); await input("#complaint-description", title(label));
    await click("Submit complaint"); await until(text("Complaint submitted. Tracking reference:"));
    return dbUntil(() => db.complaint.findFirst({ where: { submittedBy: a.studentA.id, description: title(label), ...options }, orderBy: { createdAt: "desc" } }));
  };

  await step("Authentication: native sign-in, invalid credentials, all four roles and logout", async () => {
    await navigate("/login"); await input("input[name=email]", a.studentA.email); await input("input[name=password]", "incorrect-password"); await click("Sign in");
    await until("!!document.querySelector('[role=alert]')");
    for (const actor of ["studentA", "warden", "manager", "kitchen"]) {
      await login(actor); await click("Sign out"); await until("location.pathname==='/login'"); await get("/api/schedules", 401);
    }
  });
  await step("Database regression: real transaction survives a read-only query over five seconds", async () => {
    const { prisma } = await import("../src/data/database/prisma.ts");
    try {
      const rows = await prisma.$transaction(async tx => {
        await tx.$queryRaw`SELECT 1::int AS alive FROM pg_sleep(5.2)`;
        return tx.$queryRaw`SELECT 1::int AS alive`;
      });
      assert.equal(rows[0].alive, 1);
    } finally { await prisma.$disconnect(); }
  });
  await step("Authentication: inactive synthetic account cannot sign in", async () => {
    if (!a.inactive) {
      const password = `E2E-${randomUUID()}`;
      const account = await db.user.create({ data: { email: `inactive-${p.toLowerCase()}@example.invalid`, fullName: `${p} inactive`, role: "STUDENT", isActive: false, passwordHash: await bcrypt.hash(password, 10) } });
      a.inactive = { id: account.id, email: account.email, password, synthetic: true }; persist();
    }
    await send("Network.clearBrowserCookies"); await navigate("/login");
    await input('input[name=email]', a.inactive.email); await input('input[name=password]', a.inactive.password); await click("Sign in");
    await until("!!document.querySelector('[role=alert]')"); await get("/api/schedules", 401);
  });
  await step("Room management: Manager creates house/rooms, primary Warden and Student placements", async () => {
    await login("manager"); await navigate("/room-management");
    await fieldIn(form("Add a house"), "name", title("House")); await click("Save", form("Add a house"));
    const house = await dbUntil(() => db.house.findFirst({ where: { name: title("House") } })); await recordId("house", house.id);
    for (const [key, number] of [["room", `${p}-A`], ["transferRoom", `${p}-B`]]) {
      await until(`!!(${form("Add a room")})?.querySelector('option[value="${house.id}"]')`);
      await selectIn(form("Add a room"), "houseId", house.id); await fieldIn(form("Add a room"), "roomNumber", number); await fieldIn(form("Add a room"), "capacity", "3"); await click("Save", form("Add a room"));
      const room = await dbUntil(() => db.room.findFirst({ where: { houseId: house.id, roomNumber: number } })); await recordId(key, room.id);
    }
    await selectIn(form("Assign a Warden"), "houseId", house.id); await fieldIn(form("Assign a Warden"), "userId", a.warden.id);
    await evaluate(`(${form("Assign a Warden")}).querySelector('[name=primary]').click()`); await click("Save", form("Assign a Warden"));
    await dbUntil(() => db.house.findFirst({ where: { id: house.id, primaryWardenId: a.warden.id } }));
    for (const actor of ["studentA", "studentB"]) {
      await fieldIn(form("Place or transfer a student"), "userId", a[actor].id); await selectIn(form("Place or transfer a student"), "roomId", ids.room); await click("Save", form("Place or transfer a student"));
      await dbUntil(() => db.roomResident.findFirst({ where: { userId: a[actor].id, roomId: ids.room, endedAt: null } }));
    }
    await reload("/room-management", `${p}-A`); await screenshot("rooms-manager");
  });
  await step("Room membership: Warden verifies both Students; refresh persists verification", async () => {
    need("room"); await login("warden"); await navigate("/room-management");
    for (const actor of ["studentA", "studentB"]) {
      await click("Verify assignment", region(a[actor].id));
      await dbUntil(() => db.roomResident.findFirst({ where: { userId: a[actor].id, roomId: ids.room, endedAt: null, verifiedAt: { not: null } } }));
    }
    await reload("/room-management", "Verified");
  });
  await step("Permissions: anonymous/wrong-role routes and private Student records", async () => {
    await login("studentA"); await get("/api/room-management", 403); await get("/api/warden/complaints", 403); await get("/api/kitchen/portion-logs?date=2026-11-29", 403);
    await login("otherWarden"); const directory = await get("/api/room-management"); assert.ok(!directory.houses.some(h => h.id === ids.house));
  });
  await step("Schedules: native create/edit/reset/validation, refresh and database persistence", async () => {
    await login("studentA"); await navigate("/schedule"); await until("!document.body.innerText.includes('Loading your schedule')");
    await input("#schedule-title", title("Activity")); await input("#schedule-description", "Live browser persistence fixture");
    const start = new Date(Date.now() + 20 * 60000), end = new Date(+start + 60 * 60000);
    await change("#schedule-start", karachi(start)); await change("#schedule-end", karachi(end)); await click("Add activity");
    const record = await dbUntil(() => db.personalSchedule.findFirst({ where: { userId: a.studentA.id, title: title("Activity") } })); await recordId("schedule", record.id);
    await click("Edit", region(title("Activity"))); await input("#schedule-description", "Edited through real controls"); await click("Save changes");
    await dbUntil(() => db.personalSchedule.findFirst({ where: { id: record.id, description: "Edited through real controls" } }));
    await reload("/schedule", title("Activity")); await click("Edit", region(title("Activity"))); await input("#schedule-title", title("Discarded")); await click("Cancel edit");
    assert.equal((await db.personalSchedule.findUnique({ where: { id: record.id } })).title, title("Activity"));
    await input("#schedule-title", title("Invalid")); await change("#schedule-start", karachi(end)); await change("#schedule-end", karachi(start)); await click("Add activity"); await until(text("Enter valid times"));
    assert.equal(await db.personalSchedule.count({ where: { userId: a.studentA.id, title: title("Invalid") } }), 0);
    await login("studentB"); await navigate("/schedule"); await until("!document.body.innerText.includes('Loading your schedule')"); assert.ok(!(await evaluate(text(title("Activity"))))); await get(`/api/schedules/${record.id}`, 404);
  });
  await step("Responsibilities: proposal, Warden distribution, both accept/complete and assistance", async () => {
    freshTitle("Proposed duty");
    need("room"); await login("studentA"); await navigate("/responsibilities"); await until("!!document.querySelector('main > details')"); await evaluate("document.querySelector('main > details').open=true");
    const root = "document.querySelector('main > details')";
    await fieldIn(root, "title", title("Proposed duty")); await fieldIn(root, "description", "Shared synthetic duty"); await selectIn(root, "dueAt", karachi(new Date(Date.now() + 48 * 3600000))); await click("Propose duty", root);
    const duty = await dbUntil(() => db.responsibility.findFirst({ where: { title: title("Proposed duty"), roomId: ids.room } })); await recordId("duty", duty.id);
    await login("warden"); await navigate("/responsibilities"); await openDetails(region(title("Proposed duty")));
    await selectIn(region(title("Proposed duty")), "acceptanceDeadline", karachi(new Date(Date.now() + 6 * 3600000)));
    for (const actor of ["studentA", "studentB"]) await evaluate(`(${region(title("Proposed duty"))}).querySelector('input[name=assignees][value="${a[actor].id}"]').click()`);
    await click("Save distribution", region(title("Proposed duty")));
    await dbUntil(() => db.responsibility.findFirst({ where: { id: duty.id, distributedAt: { not: null } } }));
    for (const actor of ["studentA", "studentB"]) {
      await dutyAction(actor, "Proposed duty", "Accept");
      await dbUntil(() => db.responsibilityAssignment.findFirst({ where: { responsibilityId: duty.id, studentUserId: a[actor].id, status: "ACCEPTED" } }));
    }
    await dutyAction("studentA", "Proposed duty", "Request Warden assistance");
    await dbUntil(() => db.assistanceRequest.findFirst({ where: { responsibilityId: duty.id, status: "ACTIVE" } }));
    await login("warden"); await reload("/warden/responsibility-assistance", title("Proposed duty"));
    for (const actor of ["studentA", "studentB"]) await dutyAction(actor, "Proposed duty", "Mark my part complete");
    await dbUntil(() => db.responsibility.findFirst({ where: { id: duty.id, status: "COMPLETED" } }));
    await reload("/responsibilities", title("Proposed duty"));
  });
  await step("Responsibilities: fairness/reopen/withdrawal review controls and redistribution", async () => {
    const reopening = await createDuty("Reopen duty"); await recordId("reopenDuty", reopening.id);
    for (const actor of ["studentA", "studentB"]) await dutyAction(actor, "Reopen duty", "Accept");
    for (const actor of ["studentA", "studentB"]) await dutyAction(actor, "Reopen duty", "Mark my part complete");
    await dbUntil(() => db.responsibility.findFirst({ where: { id: reopening.id, status: "COMPLETED" } }));
    await login("studentA"); await navigate("/responsibilities");
    await selectIn(region(title("Reopen duty")), "kind", "reopen"); await fieldIn(region(title("Reopen duty")), "note", "Synthetic reopening request"); await click("Send request", region(title("Reopen duty")));
    await dbUntil(() => db.responsibilityReview.findFirst({ where: { responsibilityId: reopening.id, kind: "reopen" } }));
    await login("warden"); await navigate("/responsibilities"); await click("Approve", region(title("Reopen duty")));
    await dbUntil(() => db.responsibility.findFirst({ where: { id: reopening.id, status: "ACTIVE" } }));
    const second = await createDuty("Review duty"); await recordId("reviewDuty", second.id);
    await dutyAction("studentA", "Review duty", "Accept"); await dutyAction("studentB", "Review duty", "Decline");
    await login("studentA"); await navigate("/responsibilities");
    for (const kind of ["fairness", "withdraw"]) {
      await selectIn(region(title("Review duty")), "kind", kind); await fieldIn(region(title("Review duty")), "note", `Synthetic ${kind} request`); await click("Send request", region(title("Review duty")));
      await dbUntil(() => db.responsibilityReview.findFirst({ where: { responsibilityId: second.id, kind } }));
    }
    await login("warden"); await navigate("/responsibilities"); await click("Mark reviewed", region(title("Review duty"))); await ready(); await click("Approve", region(title("Review duty")));
    await dbUntil(() => db.responsibility.findFirst({ where: { id: second.id, needsRedistribution: true } }));
    await openDetails(region(title("Review duty"))); await selectIn(region(title("Review duty")), "acceptanceDeadline", karachi(new Date(Date.now() + 6 * 3600000))); await click("Save distribution", region(title("Review duty")));
    await ready(); await click("Cancel duty", region(title("Review duty"))); await dbUntil(() => db.responsibility.findFirst({ where: { id: second.id, status: "CANCELLED" } }));
  });
  await step("Responsibilities: wording-only edit and cancellation review approve/decline", async () => {
    const duty = await createDuty("Wording duty"); await recordId("wordingDuty", duty.id);
    const assignments = await db.responsibilityAssignment.findMany({ where: { responsibilityId: duty.id }, orderBy: { id: "asc" } });
    await openDetails(region(title("Wording duty")));
    const wording = `[...(${region(title("Wording duty"))}).querySelectorAll('form')].find(f=>[...f.querySelectorAll('button')].some(b=>b.textContent==='Save wording only'))`;
    await fieldIn(wording, "description", "Spelling corrected through the UI"); await click("Save wording only", wording);
    await dbUntil(() => db.responsibility.findFirst({ where: { id: duty.id, description: "Spelling corrected through the UI" } }));
    assert.deepEqual((await db.responsibilityAssignment.findMany({ where: { responsibilityId: duty.id }, orderBy: { id: "asc" } })).map(r => r.id), assignments.map(r => r.id));
    for (const decision of ["Decline", "Approve"]) {
      await login("studentA"); await navigate("/responsibilities"); await selectIn(region(title("Wording duty")), "kind", "cancel"); await fieldIn(region(title("Wording duty")), "note", `Synthetic cancellation ${decision}`); await click("Send request", region(title("Wording duty")));
      const review = await dbUntil(() => db.responsibilityReview.findFirst({ where: { responsibilityId: duty.id, kind: "cancel", reviewedAt: null } }));
      await login("warden"); await navigate("/responsibilities"); await click(decision, region(title("Wording duty"))); await dbUntil(() => db.responsibilityReview.findFirst({ where: { id: review.id, reviewedAt: { not: null } } }));
    }
    await dbUntil(() => db.responsibility.findFirst({ where: { id: duty.id, status: "CANCELLED" } }));
  });
  await step("Complaints: submit, priority correction, start/resolve, history and linked follow-ups", async () => {
    need("room");
    const complaint = await complaintForm("Complaint"); await recordId("complaint", complaint.id);
    await login("warden"); await navigate("/warden/complaints"); await click("View details", region(complaint.roomNumber));
    await change("#warden-urgency-target", "true"); await input("#warden-urgency-reason", "Verified through live E2E"); await click("Correct urgency");
    await dbUntil(() => db.complaint.findFirst({ where: { id: complaint.id, urgencyFlag: true } }));
    await click("Start complaint"); await input("#warden-outcome", "Synthetic issue repaired"); await click("Resolve complaint");
    await dbUntil(() => db.complaint.findFirst({ where: { id: complaint.id, status: "RESOLVED" } }));
    assert.equal((await db.complaintStatusHistory.findFirst({ where: { complaintId: complaint.id, newStatus: "RESOLVED" }, orderBy: { changedAt: "desc" } })).reason, "Synthetic issue repaired");
    await login("studentA"); await navigate("/complaints"); await until(text("Synthetic issue repaired")); await screenshot("complaint-resolved");
    const labels = await evaluate(`([...(${complaintRegion(complaint.id)}).querySelectorAll('button')]).map(b=>b.textContent.trim())`);
    const recurrenceButton = labels.find(v => /recurr/i.test(v)); assert.ok(recurrenceButton);
    await click(recurrenceButton, complaintRegion(complaint.id)); await input("#complaint-description", title("Recurring complaint")); await click("Submit complaint");
    const recurring = await dbUntil(() => db.complaint.findFirst({ where: { originalComplaintId: complaint.id, description: title("Recurring complaint") } })); await recordId("recurringComplaint", recurring.id);
    await reload("/complaints", complaint.id);
    await until(`!!(${complaintRegion(complaint.id)})`);
    const disagreementButton = (await evaluate(`([...(${complaintRegion(complaint.id)}).querySelectorAll('button')]).map(b=>b.textContent.trim())`)).find(v => /disagree/i.test(v)); assert.ok(disagreementButton);
    await click(disagreementButton, complaintRegion(complaint.id)); await input("form textarea:not([id])", "Synthetic disagreement evidence"); await input("#complaint-description", title("Disagreement complaint")); await click("Submit complaint");
    const disagree = await dbUntil(() => db.complaint.findFirst({ where: { originalComplaintId: complaint.id, description: title("Disagreement complaint") } })); await recordId("disagreement", disagree.id);
    await click("Escalate to Manager", region(disagree.id));
    await dbUntil(() => db.complaint.findFirst({ where: { id: disagree.id, status: "ESCALATED" } }));
    assert.equal((await db.complaint.findUnique({ where: { id: complaint.id } })).status, "RESOLVED");
    assert.ok(await db.complaintStatusHistory.count({ where: { complaintId: complaint.id } }) >= 3);
  });
  await step("Complaints: other-Student privacy and Manager assigned scope", async () => {
    need("complaint", "disagreement"); await login("studentB"); await get(`/api/complaints/${ids.complaint}`, 404); await navigate("/complaints"); await until("!document.body.innerText.includes('Loading your complaints')"); assert.ok(!(await evaluate(text(ids.complaint))));
    await login("manager"); await navigate("/manager/complaints"); await get(`/api/manager/complaints/${ids.disagreement}`, 404);
  });
  await step("Manager: designated escalation queue/detail and final review", async () => { throw new Blocked("User selected synthetic accounts; configured designated Manager credentials are not supplied. Synthetic Manager scope denial is tested separately."); });
  await step("Complaints: designated unassigned-intake Warden triage", async () => { throw new Blocked("The unassigned-intake queue requires the configured Warden's login; user requested synthetic accounts without changing that designation."); });
  await step("Complaints: real status/urgency filter controls and list refresh", async () => {
    need("room"); const pending = await complaintForm("Filter Pending"), active = await complaintForm("Filter Active");
    await login("warden"); await navigate("/warden/complaints"); await click("View details", region(active.roomNumber)); await click("Start complaint");
    await dbUntil(() => db.complaint.findFirst({ where: { id: active.id, status: "IN_PROGRESS" } }));
    await click("View details", region(pending.roomNumber)); await change("#warden-urgency-target", "true"); await input("#warden-urgency-reason", "Synthetic filter fixture"); await click("Correct urgency");
    await dbUntil(() => db.complaint.findFirst({ where: { id: pending.id, urgencyFlag: true } }));
    await change("#warden-status-filter", "Pending"); await change("#warden-urgency-filter", "true"); await until(`!!(${region(pending.roomNumber)}) && !(${region(active.roomNumber)})`);
    await change("#warden-urgency-filter", "false"); await until(`!(${region(pending.roomNumber)}) && !document.body.innerText.includes('Loading complaints')`);
    await change("#warden-urgency-filter", ""); await change("#warden-status-filter", "In Progress"); await until(`!!(${region(active.roomNumber)}) && !(${region(pending.roomNumber)})`);
    await navigate("/warden/complaints"); await until(`!!(${region(active.roomNumber)})`);
  });
  await step("Fixture cleanup: close only aged synthetic house complaints through Warden actions", async () => {
    need("house");
    const pending = await db.complaint.findMany({ where: { submittedHouseId: ids.house, submittedBy: { in: [a.studentA.id, a.studentB.id] }, submittedAt: { lt: new Date(Date.now() - 18 * 3600000) }, status: { in: ["PENDING", "IN_PROGRESS"] } } });
    await login("warden");
    while (pending.length) {
      await navigate("/warden/complaints"); await change("#warden-status-filter", pending[0].status === "PENDING" ? "Pending" : "In Progress");
      await click("View details", region(pending[0].roomNumber)); await until("!!document.querySelector('aside[aria-label=\"Complaint details\"]')?.textContent.match(/Tracking reference: [a-f0-9-]{36}/)");
      const selected = await evaluate("document.querySelector('aside[aria-label=\"Complaint details\"]').textContent.match(/Tracking reference: ([a-f0-9-]{36})/)[1]");
      const index = pending.findIndex(record => record.id === selected); assert.ok(index >= 0, "Cleanup must select only a prevalidated synthetic complaint");
      if (pending[index].status === "PENDING") await click("Start complaint");
      await input("#warden-outcome", "Synthetic E2E fixture completed after worker verification"); await click("Resolve complaint");
      await dbUntil(() => db.complaint.findFirst({ where: { id: selected, status: "RESOLVED" } })); pending.splice(index, 1);
    }
  });

  // Remaining modules are defined below; all writes continue through the browser.
  await mealAndLaundry(c, { need, text, dbUntil, title, ready, reload, createDuty });
  await lostFoundAndWorker(c, { need, text, dbUntil, title, ready, reload, createDuty, complaintForm });
}

async function mealAndLaundry(c, h) {
  const { assert, db, state, step, Blocked, evaluate, until, navigate, click, input, change, check, login, screenshot, region, get, recordId } = c;
  const { need, text, dbUntil, title, reload } = h, { accounts: a, fixtureIds: ids, prefix: p } = state;
  await step("Menus: Kitchen draft, 21 actual inputs, save/publish and Student refresh", async () => {
    const date = new Date(Date.now() + 14 * 86400000); date.setUTCHours(0, 0, 0, 0); date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
    while (await db.weeklyMenu.findUnique({ where: { weekStartDate: date } })) date.setUTCDate(date.getUTCDate() + 7);
    await recordId("mealDate", date.toISOString().slice(0, 10));
    await login("kitchen"); await navigate("/kitchen/menus"); await change("main input[type=date]", ids.mealDate); await click("Create draft");
    const menu = await dbUntil(() => db.weeklyMenu.findUnique({ where: { weekStartDate: date } })); await recordId("menu", menu.id);
    await click("Save and publish"); await until("!!document.querySelector('main [role=alert]')"); assert.equal((await db.weeklyMenu.findUnique({ where: { id: menu.id } })).status, "DRAFT");
    for (let i = 0; i < 7; i++) for (const meal of ["BREAKFAST", "LUNCH", "DINNER"]) {
      const day = new Date(+date + i * 86400000).toISOString().slice(0, 10);
      await input(`input[name="${day}:${meal}:name"]`, title(`${meal} ${i}`));
    }
    await click("Save menu"); await dbUntil(async () => await db.menuItem.count({ where: { weeklyMenuId: menu.id } }) === 21);
    await click("Save and publish"); await dbUntil(() => db.weeklyMenu.findFirst({ where: { id: menu.id, status: "PUBLISHED" } }));
    await login("studentA"); await navigate("/meals/menu"); await change("main input[type=date]", ids.mealDate); await until(text(title("BREAKFAST 0"))); await screenshot("student-published-menu");
    await navigate("/meals/menu"); await change("main input[type=date]", ids.mealDate); await until(text(title("LUNCH 0")));
  });
  await step("Meals: Warden approval, Student reservation/linked notice, Kitchen/Warden copies", async () => {
    // A prior interrupted journey can have persisted its ticket already.
    // Exercise a new available meal rather than clicking a correctly hidden button.
    const existing = await db.mealReservation.findMany({ where: { userId: a.studentA.id, mealDate: new Date(ids.mealDate) }, select: { mealType: true } });
    const mealType = ["BREAKFAST", "LUNCH", "DINNER"].find(type => !existing.some(ticket => ticket.mealType === type));
    assert.ok(mealType, "Meal fixture has no unused meal; create a fresh synthetic menu date before repeating this case");
    need("mealDate", "menu", "room"); await login("warden"); await navigate("/warden/meal-arrangements"); await change("main input[type=date]", ids.mealDate);
    await change("main > label select", mealType);
    await until("!!document.querySelector('input[name=studentId]')"); await input("input[name=studentId]", a.studentA.id); await check('input[name=verified]'); await click("Record approval for selected meal");
    await dbUntil(() => db.mealApproval.findFirst({ where: { studentId: a.studentA.id, mealDate: new Date(ids.mealDate), mealType } }));
    await login("studentA"); await navigate("/meals/arrangements"); await change("main input[type=date]", ids.mealDate); await change("main > label select", mealType); await click("Reserve this meal");
    const ticket = await dbUntil(() => db.mealReservation.findFirst({ where: { userId: a.studentA.id, mealDate: new Date(ids.mealDate), mealType } })); await recordId("ticket", ticket.id);
    await input('textarea[name=explanation]', title("University commitment")); await change('select[name=reservationId]', ticket.id); await click("Send collection notice");
    const notice = await dbUntil(() => db.mealCollectionNotice.findFirst({ where: { userId: a.studentA.id, reservationId: ticket.id } })); await recordId("notice", notice.id);
    await navigate("/meals/arrangements"); await change("main input[type=date]", ids.mealDate); await until(text(ticket.id)); await until(text(title("University commitment")));
    for (const [actor, path] of [["kitchen", "/kitchen/meal-arrangements"], ["warden", "/warden/meal-arrangements"]]) {
      await login(actor); await navigate(path); await change("main input[type=date]", ids.mealDate); await until(text(ticket.id)); await until(text(title("University commitment")));
    }
  });
  await step("Portions: Kitchen logging, matching/mismatching final audits and immutable snapshots", async () => {
    need("mealDate", "menu"); const logIds = [];
    await login("kitchen"); await navigate("/kitchen/portion-logs"); await change("main input[type=date]", ids.mealDate);
    for (const portions of [12, 18]) {
      await input('input[name=portionCount]', portions); await click("Log allocation");
      const record = await dbUntil(() => db.mealPortionLog.findFirst({ where: { loggedBy: a.kitchen.id, mealDate: new Date(ids.mealDate), portionCount: portions } })); logIds.push(record.id);
    }
    await recordId("portionLogs", logIds); await login("warden"); await navigate("/warden/portion-logs"); await change("main input[type=date]", ids.mealDate);
    for (const [index, id] of logIds.entries()) {
      const r = region(id); await c.fieldIn(r, "observedPortions", index ? 15 : 12); if (index) await c.fieldIn(r, "description", title("Missing three portions")); await click("Record final audit", r);
      await dbUntil(() => db.mealPortionAudit.findUnique({ where: { portionLogId: id } }));
    }
    assert.equal(await db.mealPortionDiscrepancy.count({ where: { portionLogId: { in: logIds } } }), 1);
    await navigate("/warden/portion-logs"); await change("main input[type=date]", ids.mealDate); await until(text("Missing three portions"));
    await login("kitchen"); await navigate("/kitchen/menus"); await change("main input[type=date]", ids.mealDate); await input(`input[name="${ids.mealDate}:BREAKFAST:name"]`, title("Edited menu")); await click("Save menu"); await until(text("Menu saved."));
    const logs = await db.mealPortionLog.findMany({ where: { id: { in: logIds } } }); assert.ok(logs.every(log => log.itemNameSnapshot === title("BREAKFAST 0")));
    if (ids.ticket) { await login("studentA"); await navigate("/meals/arrangements"); await change("main input[type=date]", ids.mealDate); await until(text(title("BREAKFAST 0"))); }
  });
  await step("Manager collection windows: display existing settings", async () => { await login("manager"); await navigate("/manager/meal-collection-windows"); await until("document.querySelectorAll('main input[type=time]').length===6"); assert.equal((await get("/api/manager/meal-collection-windows")).windows.length, 3); });
  await step("Manager collection windows: invalid form submission leaves shared settings unchanged", async () => {
    await login("manager"); await navigate("/manager/meal-collection-windows");
    const before = (await get("/api/manager/meal-collection-windows")).windows;
    const root = c.form("Breakfast"); await c.selectIn(root, "opensAt", "09:00"); await c.selectIn(root, "closesAt", "09:00"); await click("Save breakfast hours", root);
    await until(text("Closing time must be later than opening time on the same day."));
    assert.deepEqual((await get("/api/manager/meal-collection-windows")).windows, before);
  });
  await step("Manager collection windows: changing global shared settings", async () => { throw new Blocked("Collection windows are global, not isolated to synthetic records. Existing values are read; shared operational settings are not changed."); });
  await step("Laundry: real selectors/reservation, refresh, other-Student privacy and cancellation", async () => {
    await login("studentA"); await navigate("/laundry");
    const machines = await get("/api/laundry/machines"); if (!machines.machines.length) throw new Blocked("No active machine has been provisioned; no shared machine configuration is changed.");
    const date = new Date(Date.now() + 2 * 86400000 + 5 * 3600000).toISOString().slice(0, 10); await change("main input[type=date]", date); await click("Reserve slot");
    const reservation = await dbUntil(() => db.laundryReservation.findFirst({ where: { userId: a.studentA.id, status: "CONFIRMED" }, include: { slot: true } })); await recordId("laundry", reservation.id);
    await reload("/laundry", "Cancel reservation");
    await login("studentB"); await navigate("/laundry"); await change("main input[type=date]", date); await until("!document.body.innerText.includes('Loading slots')");
    assert.ok(!(await get("/api/laundry/reservations/mine")).reservations.some(r => r.id === reservation.id));
    const availability = await get(`/api/laundry/slots?machineId=${reservation.slot.machineId}&date=${date}`); assert.equal(availability.slots.find(s => s.id === reservation.slotId).status, "BOOKED");
    await login("studentA"); await navigate("/laundry"); await click("Cancel reservation");
    await dbUntil(() => db.laundryReservation.findFirst({ where: { id: reservation.id, status: "CANCELLED" } })); await navigate("/laundry"); await until("document.body.innerText.toLowerCase().includes('cancelled')");
  });
  await step("Laundry: concurrent real HTTP bookings from two UI-authenticated sessions", async () => {
    const cookies = {};
    for (const actor of ["studentA", "studentB"]) {
      await login(actor);
      cookies[actor] = (await c.send("Network.getCookies", { urls: [c.base] })).cookies.map(cookie => `${cookie.name}=${cookie.value}`).join("; ");
    }
    const machines = await get("/api/laundry/machines"); if (!machines.machines.length) throw new Blocked("No active machines.");
    const date = c.karachi(new Date(Date.now() + 2 * 86400000)).slice(0, 10);
    const slots = (await get(`/api/laundry/slots?machineId=${machines.machines[0].id}&date=${date}`)).slots;
    const slot = slots.find(slot => slot.status === "AVAILABLE"); if (!slot) throw new Blocked("No free future slot is available; existing reservations are not disturbed.");
    const statuses = await Promise.all(["studentA", "studentB"].map(async actor => {
      const response = await fetch(c.base + "/api/laundry/reservations", { method: "POST", headers: { origin: c.base, cookie: cookies[actor], "content-type": "application/json" }, body: JSON.stringify({ slotId: slot.id }) });
      await response.arrayBuffer(); state.network.push({ method: "POST", path: "/api/laundry/reservations", status: response.status, source: "concurrent authenticated HTTP", at: new Date().toISOString() });
      return response.status;
    }));
    if (statuses.every(status => status === 409)) throw new Blocked("Availability changed before the race; no other person's reservation is touched.");
    assert.deepEqual(statuses.sort(), [201, 409]);
    const bookings = await db.laundryReservation.findMany({ where: { slotId: slot.id, status: "CONFIRMED" } }); assert.equal(bookings.length, 1);
    const actor = ["studentA", "studentB"].find(actor => a[actor].id === bookings[0].userId); assert.ok(actor, "The sole winner must be a synthetic session");
    await login(actor); await navigate("/laundry");
    while (await db.laundryReservation.count({ where: { userId: a[actor].id, status: "CONFIRMED" } })) { await click("Cancel reservation"); await until(text("Reservation cancelled.")); await navigate("/laundry"); }
    assert.equal((await db.laundryReservation.findUnique({ where: { id: bookings[0].id } })).status, "CANCELLED");
  });
}

async function lostFoundAndWorker(c, h) {
  const { assert, db, state, directory, step, Blocked, send, evaluate, until, navigate, click, input, change, login, screenshot, region, get, recordId, sleep, karachi } = c;
  const { need, text, dbUntil, title, reload, createDuty, complaintForm } = h, { accounts: a, fixtureIds: ids } = state;
  const showNotification = async label => {
    await navigate("/notifications"); await until("!document.body.innerText.includes('Loading notifications')");
    for (let page = 0; page < 50; page++) {
      if (await evaluate(text(label))) return;
      const count = await evaluate("document.querySelectorAll('main li').length");
      await click("Load more"); await until(`document.querySelectorAll('main li').length>${count}`);
    }
    throw Error("Notification was not found through inbox pagination");
  };
  const report = async (name, photo) => {
    await login("studentA"); await navigate("/lost-found"); await change('select[name=itemType]', "FOUND"); await input('input[name=title]', title(name)); await input('input[name=location]', title("Library")); await input('form textarea[name=description]', title("Blue bottle with unique synthetic marks")); await change('input[name=eventDate]', karachi(new Date()).slice(0, 10));
    if (photo) {
      const path = join(directory, "synthetic-photo.png"); writeFileSync(path, await sharp({ create: { width: 20, height: 20, channels: 3, background: "blue" } }).png().toBuffer());
      const doc = await send("DOM.getDocument"); const file = await send("DOM.querySelector", { nodeId: doc.root.nodeId, selector: "input[type=file]" }); await send("DOM.setFileInputFiles", { nodeId: file.nodeId, files: [path] });
    }
    await click("Submit report");
    await until(`${text("Report submitted.")} || !!document.querySelector('main [role=alert]')`);
    const record = await db.lostFoundItem.findFirst({ where: { reportedBy: a.studentA.id, title: title(name) } });
    if (!record) throw Error("Real report submission failed: " + (await evaluate("[...document.querySelectorAll('main [role=alert]')].map(e=>e.textContent).join('; ')")));
    return record;
  };
  await step("Lost & Found: actual photo upload, private signed image and refresh", async () => {
    const item = await report("Photo item", true); await recordId("photoItem", item.id);
    assert.equal(await db.lostFoundImage.count({ where: { itemId: item.id } }), 1);
    await click("View photo 1"); await until("document.querySelector('section[aria-label=\"Report details\"] img')?.naturalWidth>0");
    await screenshot("real-supabase-photo");
    await login("studentB"); await navigate("/lost-found"); await input('input[name=search]', title("Photo item")); await click("Search"); await click("View details", region(title("Photo item"))); await click("View photo 1"); await until("document.querySelector('section[aria-label=\"Report details\"] img')?.naturalWidth>0");
  });
  await step("Lost & Found: text report, filters, ownership claim and private history", async () => {
    const item = await report("Claim item", false); await recordId("claimItem", item.id);
    await login("studentB"); await navigate("/lost-found"); await input('input[name=search]', title("Claim item")); await click("Search"); await click("View details", region(title("Claim item")));
    await input('section[aria-label="Report details"] textarea[name=description]', "Synthetic ownership evidence"); await click("Submit claim");
    const claim = await dbUntil(() => db.lostFoundClaim.findFirst({ where: { itemId: item.id, claimantUserId: a.studentB.id } })); await recordId("claim", claim.id);
    await navigate("/lost-found"); await until(text(title("Claim item")));
    await login("studentA"); const mine = await get("/api/lost-found/claims/mine"); assert.ok(!mine.claims.some(claim => claim.id === ids.claim));
    await login("warden"); await get("/api/warden/lost-found/claims", 403);
  });
  await step("Lost & Found: real private-image access and signed-URL lifetime", async () => {
    need("photoItem"); await login("studentB"); await navigate("/lost-found"); await input('input[name=search]', title("Photo item")); await click("Search"); await click("View details", region(title("Photo item"))); await click("View photo 1");
    await until("document.querySelector('section[aria-label=\"Report details\"] img')?.naturalWidth>0");
    const value = await evaluate("document.querySelector('section[aria-label=\"Report details\"] img').src");
    const url = new URL(value); const unsigned = await fetch(new URL(url.pathname, url.origin)); assert.ok([400, 401, 403, 404].includes(unsigned.status), "Private object must reject an unsigned request");
    const token = url.searchParams.get("token"); assert.ok(token);
    const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    assert.ok(claims.exp * 1000 > Date.now());
    state.privatePhoto = { url: value, expiresAt: claims.exp * 1000 };
    state.storageEvidence = { unsignedStatus: unsigned.status, signedBrowserImageLoaded: true, expiresAt: new Date(claims.exp * 1000).toISOString() }; c.persist();
  });
  await step("Lost & Found: designated Warden approval/rejection and handover", async () => { throw new Blocked("User selected synthetic accounts; the hostel-wide designated Warden's login is unavailable. Ordinary Warden denial is tested; no role or designation is changed."); });
  await step("Worker setup: real UI complaints/duty, isolated temporal fixtures only", async () => {
    const manual = await complaintForm("Manual aged"), auto = await complaintForm("Automatic aged");
    await recordId("workerManual", manual.id); await recordId("workerAuto", auto.id);
    for (const [record, hours] of [[manual, 19], [auto, 25]]) {
      assert.equal(record.submittedBy, a.studentA.id);
      const past = new Date(Date.now() - hours * 3600000);
      await db.complaint.update({ where: { id: record.id }, data: { submittedAt: past } });
      await db.complaintStatusHistory.updateMany({ where: { complaintId: record.id }, data: { changedAt: past } });
    }
    const duty = await createDuty("Worker duty"); await recordId("workerDuty", duty.id);
    for (const actor of ["studentA", "studentB"]) { await login(actor); await navigate("/responsibilities"); await click("Accept", region(title("Worker duty"))); await dbUntil(() => db.responsibilityAssignment.findFirst({ where: { responsibilityId: duty.id, studentUserId: a[actor].id, status: "ACCEPTED" } })); }
    await db.responsibility.update({ where: { id: duty.id }, data: { dueAt: new Date(Date.now() + 45 * 60000) } });
    await db.responsibilityAssignment.updateMany({ where: { responsibilityId: duty.id }, data: { reminderEligibleAt: new Date(Date.now() - 2 * 3600000) } });
  });
  await step("Worker: existing process delivers reminders and 18/24-hour complaint transitions", async () => {
    need("schedule", "workerDuty", "workerManual", "workerAuto");
    await dbUntil(async () => {
      const [activity, responsibility, manual, auto] = await Promise.all([
        db.notification.count({ where: { userId: a.studentA.id, type: "schedule_activity", relatedEntityId: ids.schedule } }),
        db.responsibilityAssignment.count({ where: { responsibilityId: ids.workerDuty, lastReminderAt: { not: null } } }),
        db.complaint.findUnique({ where: { id: ids.workerManual } }), db.complaint.findUnique({ where: { id: ids.workerAuto } }),
      ]);
      return activity === 1 && responsibility === 2 && (manual.manualEscalationEligibleAt || manual.status === "ESCALATED" && manual.manualEscalationRequestedAt) && auto.status === "ESCALATED";
    }, 370000);
    const jobs = await db.workerJobRun.findMany({ where: { targetId: { in: [ids.schedule, ids.workerManual, ids.workerAuto] }, status: "SUCCEEDED" } }); assert.ok(jobs.length >= 3);
    await login("studentA"); await navigate("/complaints");
    if ((await db.complaint.findUnique({ where: { id: ids.workerManual } })).status !== "ESCALATED") await click("Escalate to Manager", region(ids.workerManual));
    await dbUntil(() => db.complaint.findFirst({ where: { id: ids.workerManual, status: "ESCALATED", manualEscalationRequestedAt: { not: null } } }));
    await showNotification("Upcoming activity"); await screenshot("real-worker-reminders");
    const workerDuty = await db.responsibility.findUnique({ where: { id: ids.workerDuty } });
    if (!["CANCELLED", "COMPLETED"].includes(workerDuty.status)) await db.responsibility.update({ where: { id: ids.workerDuty }, data: { dueAt: new Date(Date.now() - 61 * 60000) } });
  });
  await step("Navigation: every existing role page, desktop/mobile links and refresh", async () => {
    const routes = { studentA: ["/", "/schedule", "/responsibilities", "/complaints", "/meals/menu", "/meals/arrangements", "/laundry", "/lost-found", "/notifications"], warden: ["/", "/room-management", "/responsibilities", "/warden/responsibility-assistance", "/warden/complaints", "/warden/meal-arrangements", "/warden/portion-logs", "/notifications"], kitchen: ["/", "/kitchen/menus", "/kitchen/meal-arrangements", "/kitchen/portion-logs", "/notifications"], manager: ["/", "/manager/complaints", "/manager/meal-collection-windows", "/room-management", "/responsibilities", "/notifications"] };
    for (const [actor, paths] of Object.entries(routes)) {
      await login(actor);
      for (const path of paths) { await navigate(path); assert.equal(await evaluate("document.querySelectorAll('main h1').length"), 1, `${actor} ${path}`); }
      await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: false }); await click("Open navigation");
      await until("document.querySelector('.shell-menu-button').getAttribute('aria-expanded')==='true'"); await screenshot(`mobile-${actor}`);
      await evaluate("document.querySelector('.shell-navigation a').click()"); await until("location.pathname==='/'");
      await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
    }
  });
  await step("Worker: real incomplete-duty timeout, Warden notification and deduplication", async () => {
    need("workerDuty");
    await dbUntil(async () => await db.responsibilityAssignment.count({ where: { responsibilityId: ids.workerDuty, incompleteConfirmationSource: "timeout" } }) === 2, 370000);
    const notices = await db.notification.findMany({ where: { userId: a.warden.id, relatedEntityId: ids.workerDuty, type: "responsibility_incomplete" } }); assert.equal(notices.length, 1);
    await login("warden"); await navigate("/notifications"); await until(text("Shared duty confirmed incomplete")); await navigate("/responsibilities"); await click("Cancel duty", region(title("Worker duty")));
    await dbUntil(() => db.responsibility.findFirst({ where: { id: ids.workerDuty, status: "CANCELLED" } }));
  });
  await step("Notifications: own inbox, mark read, refresh persistence and privacy", async () => {
    await login("studentA"); await navigate("/notifications"); await click("Mark as read");
    const notification = await dbUntil(() => db.notification.findFirst({ where: { userId: a.studentA.id, isRead: true } }));
    await navigate("/notifications"); await until("!document.body.innerText.includes('Loading notifications')");
    assert.equal((await db.notification.findUnique({ where: { id: notification.id } })).isRead, true);
    await login("studentB"); const inbox = await get("/api/notifications"); assert.ok(!inbox.notifications.some(n => n.id === notification.id));
  });
  await step("Notifications: native load-more and exact read-action persistence", async () => {
    // A fresh run may have exactly one page of notifications at this point.
    // Generate additional records through the existing duty UI, then cancel
    // that synthetic duty normally; never assume pagination fixtures exist.
    while (await db.notification.count({ where: { userId: a.studentA.id } }) <= 20) {
      const duty = await createDuty("Pagination duty", [a.studentA.id]);
      await click("Cancel duty", region(title("Pagination duty")));
      await dbUntil(() => db.responsibility.findFirst({ where: { id: duty.id, status: "CANCELLED" } }));
    }
    await login("studentA"); await navigate("/notifications"); await until("!document.body.innerText.includes('Loading notifications')");
    const before = state.network.length; await click("Mark as read");
    const response = await dbUntil(async () => state.network.slice(before).find(r => r.method === "PATCH" && /^\/api\/notifications\/[^/]+\/read$/.test(r.path) && r.status === 200));
    const id = response.path.split("/").at(-2); assert.equal((await db.notification.findUnique({ where: { id } })).isRead, true);
    const count = await evaluate("document.querySelectorAll('main li').length"); await click("Load more"); await until(`document.querySelectorAll('main li').length>${count}`);
    await navigate("/notifications"); await until("!document.body.innerText.includes('Loading notifications')"); assert.equal((await db.notification.findUnique({ where: { id } })).isRead, true);
  });
  await step("Room transfer: real form preserves membership and withdraws old assignment", async () => {
    need("room", "transferRoom"); const duty = await createDuty("Transfer duty"); await recordId("transferDuty", duty.id);
    await login("studentB"); await navigate("/responsibilities"); await click("Accept", region(title("Transfer duty")));
    await login("warden"); await navigate("/room-management"); const root = c.form("Place or transfer a student"); await c.fieldIn(root, "userId", a.studentB.id); await c.selectIn(root, "roomId", ids.transferRoom); await click("Save", root);
    await dbUntil(() => db.roomResident.findFirst({ where: { userId: a.studentB.id, roomId: ids.transferRoom, verifiedAt: { not: null }, endedAt: null } }));
    const assignment = await db.responsibilityAssignment.findFirst({ where: { responsibilityId: duty.id, studentUserId: a.studentB.id } }); assert.equal(assignment.status, "WITHDRAWN");
    assert.equal((await db.responsibility.findUnique({ where: { id: duty.id } })).needsRedistribution, true);
    await navigate("/responsibilities"); await click("Cancel duty", region(title("Transfer duty")));
  });
  await step("Responsibilities: manual incomplete report after a real worker reminder, with deduplication", async () => {
    const duty = await createDuty("Manual incomplete", [a.studentA.id]); await recordId("manualIncompleteDuty", duty.id);
    await login("studentA"); await navigate("/responsibilities"); await click("Accept", region(title("Manual incomplete")));
    await dbUntil(() => db.responsibilityAssignment.findFirst({ where: { responsibilityId: duty.id, studentUserId: a.studentA.id, status: "ACCEPTED" } }));
    await db.responsibility.update({ where: { id: duty.id }, data: { dueAt: new Date(Date.now() + 45 * 60000) } });
    await db.responsibilityAssignment.updateMany({ where: { responsibilityId: duty.id }, data: { reminderEligibleAt: new Date(Date.now() - 2 * 3600000) } });
    await dbUntil(() => db.responsibilityAssignment.findFirst({ where: { responsibilityId: duty.id, lastReminderAt: { not: null } } }), 370000);
    await navigate("/responsibilities"); await click("Report my part incomplete", region(title("Manual incomplete")));
    await dbUntil(() => db.responsibilityAssignment.findFirst({ where: { responsibilityId: duty.id, incompleteConfirmationSource: "student" } }));
    await navigate("/responsibilities"); await click("Report my part incomplete", region(title("Manual incomplete"))); await c.sleep(500);
    assert.equal(await db.notification.count({ where: { userId: a.warden.id, relatedEntityId: duty.id, type: "responsibility_incomplete" } }), 1);
  });
  await step("Fixture cleanup: cancel only synthetic pending duties and active laundry bookings", async () => {
    await login("warden"); await navigate("/responsibilities");
    const directory = await get("/api/responsibilities");
    for (const duty of directory.duties.filter(d => d.title.startsWith(state.prefix) && !["COMPLETED", "CANCELLED"].includes(d.status))) {
      await click("Cancel duty", region(duty.title)); await dbUntil(() => db.responsibility.findFirst({ where: { id: duty.id, status: "CANCELLED" } }));
    }
    for (const actor of ["studentA", "studentB"]) {
      await login(actor); await navigate("/laundry");
      while (await db.laundryReservation.count({ where: { userId: a[actor].id, status: "CONFIRMED" } })) {
        await click("Cancel reservation"); await until(text("Reservation cancelled.")); await navigate("/laundry");
      }
    }
  });
  await step("Runtime signals: browser console/network and existing server/worker logs", async () => {
    assert.deepEqual(state.errors.slice(state.currentRun.errorOffset), []); assert.deepEqual(state.console.slice(state.currentRun.consoleOffset).filter(e => e.type === "error"), []);
    assert.deepEqual(state.network.slice(state.currentRun.networkOffset).filter(r => r.status >= 500), [], "Unexpected live backend 5xx responses require investigation");
    assert.ok(state.logChecks.some(check => check.path === "logs/dev.log"));
    assert.ok(state.logChecks.some(check => check.path === "logs/worker.log"));
  });
  await step("Lost & Found: actual signed URL rejects access after expiry", async () => {
    if (!state.privatePhoto) throw new Blocked("No successfully loaded real signed photo URL is available.");
    if (Date.now() < state.privatePhoto.expiresAt + 5000) throw new Blocked("Real signed URL has not expired yet; no artificial clock or provider response is used.");
    const url = new URL(state.privatePhoto.url);
    const unsigned = await fetch(new URL(url.pathname.replace("/object/sign/", "/object/public/"), url.origin));
    assert.ok([400, 401, 403, 404].includes(unsigned.status), "Private object must not be accessible through a public URL");
    const response = await fetch(state.privatePhoto.url); assert.ok([400, 401, 403].includes(response.status), "Expired signed URL remained usable");
    state.storageEvidence.expiredStatus = response.status; state.storageEvidence.publicUnsignedStatus = unsigned.status;
    const claims = JSON.parse(Buffer.from(url.searchParams.get("token").split(".")[1], "base64url").toString("utf8"));
    if (typeof claims.iat === "number") { assert.equal(claims.exp - claims.iat, 900); state.storageEvidence.signedLifetimeSeconds = claims.exp - claims.iat; }
    await login("studentA"); await navigate("/lost-found"); await input('input[name=search]', title("Photo item")); await click("Search"); await click("View details", region(title("Photo item"))); await click("View photo 1");
    await until("document.querySelector('section[aria-label=\"Report details\"] img')?.naturalWidth>0"); state.storageEvidence.freshSignedBrowserImageLoaded = true; c.persist();
  });
}
