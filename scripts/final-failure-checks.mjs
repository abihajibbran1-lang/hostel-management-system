import { SignJWT, jwtVerify } from "jose";
import { AUTH_COOKIE_NAME } from "../src/business/modules/auth/auth-cookie.ts";
import { spawn } from "node:child_process";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

export async function runFailureChecks(c) {
  const { assert, state, step, login, navigate, input, change, click, get, send, evaluate, until, sleep, region } = c;
  const text = value => `document.body.innerText.includes(${JSON.stringify(value)})`;
  const expire = async actor => {
    const cookie = (await send("Network.getCookies", { urls: [c.base] })).cookies.find(cookie => cookie.name === AUTH_COOKIE_NAME); assert.ok(cookie);
    const secret = new TextEncoder().encode(process.env.JWT_SECRET);
    const verified = await jwtVerify(cookie.value, secret, { algorithms: ["HS256"] }); assert.equal(verified.payload.sub, state.accounts[actor].id);
    const value = await new SignJWT({ role: verified.payload.role }).setProtectedHeader({ alg: "HS256" }).setSubject(state.accounts[actor].id).setExpirationTime(Math.floor(Date.now() / 1000) - 1).sign(secret);
    await send("Network.setCookie", { name: AUTH_COOKIE_NAME, value, url: c.base, path: "/", httpOnly: true, sameSite: "Lax" });
  };
  await step("Failure checks: expired signed session is rejected and prompts sign-in", async () => {
    await login("studentA"); await navigate("/schedule"); await until("!document.body.innerText.includes('Loading your schedule')");
    const cookies = (await send("Network.getCookies", { urls: [c.base] })).cookies;
    const issued = cookies.find(cookie => cookie.name === AUTH_COOKIE_NAME); assert.ok(issued);
    const secret = new TextEncoder().encode(process.env.JWT_SECRET);
    const verified = await jwtVerify(issued.value, secret, { algorithms: ["HS256"] }); assert.equal(verified.payload.sub, state.accounts.studentA.id);
    const expired = await new SignJWT({ role: "STUDENT" }).setProtectedHeader({ alg: "HS256" }).setSubject(state.accounts.studentA.id).setIssuedAt(Math.floor(Date.now() / 1000) - 60).setExpirationTime(Math.floor(Date.now() / 1000) - 1).sign(secret);
    await send("Network.setCookie", { name: AUTH_COOKIE_NAME, value: expired, url: c.base, path: "/", httpOnly: true, sameSite: "Lax" });
    try {
      await get("/api/schedules", 401); await change("#schedule-date", "2099-01-01"); await until("!!document.querySelector('main [role=alert]')");
      assert.ok(await evaluate("document.querySelector('main [role=alert]').textContent.toLowerCase().includes('sign in')"), "Expired session was presented as a generic loading/network failure instead of sign-in guidance");
    } finally { await login("studentA"); }
  });
  for (const [actor, path, trigger] of [
    ["warden", "/warden/complaints", async () => change("#warden-status-filter", "Pending")],
    ["kitchen", "/kitchen/portion-logs", async () => change("main input[type=date]", "2099-01-02")],
    ["studentA", "/complaints", async () => click("Refresh complaint status")],
  ]) await step(`Failure checks: ${actor} ${path} handles session expiry`, async () => {
    await login(actor); await navigate(path); await until("!document.querySelector('main [role=status]')?.textContent.startsWith('Loading')"); await expire(actor);
    try { await trigger(); await until("!!document.querySelector('main [role=alert]')"); assert.ok(await evaluate("document.querySelector('main [role=alert]').textContent.toLowerCase().includes('sign in')")); }
    finally { await login(actor); }
  });
  await step("Failure checks: Manager expired session stays controlled", async () => {
    await login("manager"); await expire("manager");
    try { await navigate("/manager/complaints"); await until(text("Sign in as a Manager")); }
    finally { await login("manager"); }
  });
  await step("Failure checks: unreachable database returns controlled errors with safe diagnostics", async () => {
    await login("studentA");
    const cookie = (await send("Network.getCookies", { urls: [c.base] })).cookies.find(cookie => cookie.name === AUTH_COOKIE_NAME); assert.ok(cookie);
    const child = spawn(process.execPath, ["--env-file=.env", join(process.cwd(), "scripts/database-failure-check.mjs")], { cwd: process.cwd(), env: process.env, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
    let output = "", errors = ""; child.stdout.on("data", chunk => { output += chunk; }); child.stderr.on("data", chunk => { errors += chunk; });
    child.stdin.end(JSON.stringify({ userId: state.accounts.studentA.id, token: cookie.value, base: c.base }));
    const code = await new Promise((resolve, reject) => { child.on("error", reject); child.on("close", resolve); });
    assert.equal(code, 0, `Isolated connectivity check failed: ${errors.slice(0, 250)}`);
    const result = JSON.parse(output); assert.deepEqual(result.statuses, [500, 500]); assert.equal(result.unhandledRejections, 0); assert.equal(result.databaseDiagnosticLogged, true);
  });
  await step("Failure checks: offline read terminates loading and retries successfully", async () => {
    await login("studentA"); await navigate("/schedule"); await until("!document.body.innerText.includes('Loading your schedule')");
    await send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    try { await change("#schedule-date", "2099-01-02"); await until("!!document.querySelector('main [role=alert]') && !document.body.innerText.includes('Loading your schedule')"); }
    finally { await send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); }
    await click("Try again"); await until(text("No activities are scheduled for this day."));
  });
  await step("Failure checks: stalled transport has a bounded loading state", async () => {
    await login("studentA"); await navigate("/schedule"); await until("!document.body.innerText.includes('Loading your schedule')");
    const held = [];
    const unsubscribe = c.subscribe(event => { if (event.method === "Fetch.requestPaused") held.push(event.params.requestId); });
    await send("Fetch.enable", { patterns: [{ urlPattern: "*/api/schedules*", requestStage: "Request" }] });
    let ended;
    try {
      await change("#schedule-date", "2099-01-03"); await until(text("Loading your schedule"));
      await sleep(47000);
      ended = await evaluate("!!document.querySelector('main [role=alert]') && !document.body.innerText.includes('Loading your schedule')");
    } finally {
      for (const requestId of held) {
        try { await send("Fetch.failRequest", { requestId, errorReason: "TimedOut" }); }
        catch (error) { if (!/Invalid InterceptionId|Invalid RequestId|Invalid requestId/i.test(error.message)) throw error; }
      }
      await send("Fetch.disable"); unsubscribe();
    }
    assert.ok(ended, "Schedule remained in loading after 47 seconds with a stalled transport; no client deadline terminated it");
    await click("Try again"); await until(text("No activities are scheduled for this day."));
  });
  await step("Failure checks: empty results and missing records stay controlled", async () => {
    await login("studentA"); await navigate("/schedule"); await change("#schedule-date", "2099-01-04"); await until(text("No activities are scheduled for this day."));
    const missing = "00000000-0000-4000-8000-000000000001";
    for (const path of [`/api/schedules/${missing}`, `/api/complaints/${missing}`, `/api/lost-found/items/${missing}`]) await get(path, 404);
    await get("/api/schedules/not-a-uuid", 400);
    await navigate("/meals/menu"); await change("main input[type=date]", "2099-01-04"); await until(text("No published menu for this date."));
    await login("manager"); await navigate("/manager/complaints"); await until(text("No escalated complaints assigned to you."));
  });
  await step("Failure checks: failed real image load shows recovery guidance", async () => {
    const item = await c.db.lostFoundItem.findUnique({ where: { id: state.fixtureIds.photoItem } }); assert.ok(item);
    await login("studentA"); await navigate("/lost-found"); await input('input[name=search]', item.title); await click("Search"); await click("View details", region(item.title)); await click("View photo 1");
    await until("document.querySelector('section[aria-label=\"Report details\"] img')?.naturalWidth>0");
    // Use an actually expired provider URL from the prior live run, never a fake response.
    assert.ok(state.privatePhoto && Date.now() > state.privatePhoto.expiresAt);
    await evaluate(`document.querySelector('section[aria-label="Report details"] img').src=${JSON.stringify(state.privatePhoto.url)}`);
    await sleep(3000);
    assert.ok(await evaluate("[...document.querySelectorAll('section[aria-label=\"Report details\"] [role=alert]')].some(e=>/photo|image/i.test(e.textContent))"), "Failed private image produced a broken image without a recovery message");
    await click("View photo 1"); await until("document.querySelector('section[aria-label=\"Report details\"] img')?.naturalWidth>0");
  });
  await step("Failure checks: no unhandled exceptions or promise rejections", async () => {
    assert.deepEqual(state.errors.slice(state.currentRun.errorOffset), []);
    assert.deepEqual(state.console.slice(state.currentRun.consoleOffset).filter(entry => entry.type === "error"), []);
  });
  await step("Failure checks: successful schedule create/edit after recovery and four-role login", async () => {
    await login("studentA"); await navigate("/schedule");
    const title = `${state.prefix} final recovery ${randomUUID().slice(0, 4)}`;
    await input("#schedule-title", title); await input("#schedule-description", "Recovery regression");
    await change("#schedule-start", c.karachi(new Date(Date.now() + 7 * 86400000))); await change("#schedule-end", c.karachi(new Date(Date.now() + 7 * 86400000 + 3600000))); await click("Add activity");
    await until(text(title)); const record = await c.db.personalSchedule.findFirst({ where: { userId: state.accounts.studentA.id, title } }); assert.ok(record);
    await click("Edit", region(title)); await input("#schedule-description", "Edited after recovery"); await click("Save changes"); await until("document.querySelector('#schedule-title').value===''");
    assert.equal((await c.db.personalSchedule.findUnique({ where: { id: record.id } })).description, "Edited after recovery");
    for (const actor of ["studentA", "warden", "manager", "kitchen"]) { await login(actor); assert.ok(await evaluate("!!document.querySelector('.app-shell')")); }
  });
}
