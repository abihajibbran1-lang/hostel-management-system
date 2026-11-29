import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

export async function runBrowserAudit({ base, accounts, password, mealDate, directory, api, step, prefix }) {
  const executable = process.env.RUNTIME_AUDIT_CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
  if (!existsSync(executable)) { await step("real browser workflows", async () => { throw new Error("Set RUNTIME_AUDIT_CHROME to an existing Chrome/Chromium executable"); }); return; }
  const chrome = spawn(executable, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--disable-background-networking", "--remote-debugging-port=0", `--user-data-dir=${join(directory, "chrome")}`, "about:blank"], { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
  let socket, sequence = 0;
  const pending = new Map(), errors = [], failedRequests = [], consoleMessages = [];
  const wait = ms => new Promise(done => setTimeout(done, ms));
  async function send(method, params = {}) { const id = ++sequence; return new Promise((resolve, reject) => { pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); }); }
  async function evaluate(expression) {
    const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  }
  async function until(expression, timeout = 30000) {
    for (let elapsed = 0; elapsed < timeout; elapsed += 100) { if (await evaluate(expression)) return; await wait(100); }
    throw new Error(`Browser condition timed out: ${expression.slice(0, 150)}`);
  }
  async function navigate(path) {
    await send("Page.navigate", { url: base + path });
    await until(`location.pathname === ${JSON.stringify(path.split("?")[0])} && !!document.querySelector("main")`);
    // SSR controls exist before React attaches handlers, especially on a cold dev route.
    await until("[...document.querySelectorAll('main input, main select, main textarea, main form, main button')].every(e=>Object.keys(e).some(k=>k.startsWith('__reactFiber$')))");
  }
  async function click(label, root = "document") {
    await until(`(()=>{const r=${root};const b=r&&[...r.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});return !!b&&!b.disabled})()`);
    await evaluate(`(()=>{const b=[...${root}.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!b||b.disabled)throw Error('Missing/enabled button: '+${JSON.stringify(label)});b.focus();b.click()})()`);
  }
  async function type(selector, value) {
    await until(`!!document.querySelector(${JSON.stringify(selector)}) && !document.querySelector(${JSON.stringify(selector)}).disabled`);
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "a", code: "KeyA", modifiers: 2, windowsVirtualKeyCode: 65 });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "a", code: "KeyA", modifiers: 2, windowsVirtualKeyCode: 65 });
    await send("Input.insertText", { text: value });
  }
  async function change(selector, value) {
    await until(`!!document.querySelector(${JSON.stringify(selector)}) && !document.querySelector(${JSON.stringify(selector)}).disabled`);
    await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});const proto=e.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  }
  async function login(name) {
    await send("Network.clearBrowserCookies"); await navigate("/login");
    await until("(()=>{const f=document.querySelector('form');return !!f&&Object.keys(f).some(k=>k.startsWith('__reactProps$')&&typeof f[k]?.onSubmit==='function')})()");
    await type("input[name=email]", accounts[name].email); await type("input[name=password]", password); await click("Sign in"); await until("location.pathname==='/' && !!document.querySelector('.app-shell')");
    await until("(()=>{const b=document.querySelector('.shell-sign-out');return !!b&&Object.keys(b).some(k=>k.startsWith('__reactProps$')&&typeof b[k]?.onClick==='function')})()");
  }
  async function screenshot(name) { const m = await send("Page.getLayoutMetrics"); const s = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: m.cssContentSize.width, height: Math.min(m.cssContentSize.height, 10000), scale: 1 } }); writeFileSync(join(directory, name + ".png"), Buffer.from(s.data, "base64")); }
  const region = title => `[...document.querySelectorAll('main li, main article')].find(e=>e.textContent.includes(${JSON.stringify(title)}))`;
  const submit = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).requestSubmit()`);
  const recordStep = step;
  step = (name, run) => {
    const selected = process.env.RUNTIME_AUDIT_BROWSER_CASE;
    if (selected && !selected.split("|").some(fragment => name.includes(fragment))) return Promise.resolve();
    return recordStep(name, async () => {
    try { await run(); }
    catch (error) {
      const label = name.replace(/[^a-z0-9]+/gi, "-").slice(0, 110);
      try { await screenshot(`failed-${label}`); writeFileSync(join(directory, `failed-${label}.txt`), await evaluate("document.body.innerText")); } catch {}
      throw error;
    }
    });
  };
  try {
    let output = "";
    const endpoint = await new Promise((resolve, reject) => { chrome.stderr.on("data", data => { output += data; const match = output.match(/DevTools listening on (ws:\/\/[^\s]+)/); if (match) resolve(match[1]); }); chrome.on("error", reject); setTimeout(() => reject(new Error("Chrome startup timeout")), 15000).unref(); });
    const targets = await (await fetch(`http://${new URL(endpoint).host}/json/list`)).json(); socket = new WebSocket(targets.find(t => t.type === "page").webSocketDebuggerUrl); await new Promise(done => socket.addEventListener("open", done));
    socket.addEventListener("message", event => { const result = JSON.parse(event.data); if (result.id && pending.has(result.id)) { const task = pending.get(result.id); pending.delete(result.id); result.error ? task.reject(new Error(result.error.message)) : task.resolve(result.result); } if (result.method === "Runtime.exceptionThrown") errors.push(result.params.exceptionDetails.exception?.description || result.params.exceptionDetails.text); if (result.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(result.params.type)) consoleMessages.push({ type: result.params.type, args: result.params.args.map(a => a.value ?? a.description) }); if (result.method === "Network.responseReceived" && result.params.response.status >= 500) failedRequests.push({ url: result.params.response.url, status: result.params.response.status }); });
    await send("Page.enable"); await send("Runtime.enable"); await send("Network.enable"); await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
    await step("browser: real login, schedule create/edit/cancel and notifications", async () => {
      await login("s1"); await navigate("/schedule"); await until("!document.body.innerText.includes('Loading your schedule')");
      await type("#schedule-title", `Browser activity ${prefix}`); await type("#schedule-description", "Native keyboard input");
      await change("#schedule-start", `${mealDate}T15:00`); await change("#schedule-end", `${mealDate}T16:00`); await click("Add activity");
      await until(`document.querySelector('#schedule-title').value==='' && document.body.innerText.includes(${JSON.stringify(`Browser activity ${prefix}`)})`);
      await click("Edit", region(`Browser activity ${prefix}`)); await type("#schedule-title", `Edited browser activity ${prefix}`); await click("Save changes"); await until(`document.querySelector('#schedule-title').value==='' && document.body.innerText.includes(${JSON.stringify(`Edited browser activity ${prefix}`)})`);
      await navigate("/notifications"); await until("!document.body.innerText.includes('Loading notifications')"); await click("Mark as read"); await wait(300); await screenshot("browser-schedule-inbox");
    });
    let browserComplaint;
    await step("browser: Student complaint submission and Warden detail/start/resolve", async () => {
      await login("s1"); await navigate("/complaints"); await change("#complaint-category", "Facilities"); await type("#complaint-room", `UI-${prefix}`); await type("#complaint-description", "Browser fixture complaint"); await click("Submit complaint");
      await until("document.body.innerText.includes('Complaint submitted. Tracking reference:')");
      const list = await api("s1", "GET", "/api/complaints"); browserComplaint = list.complaints.find(c => c.roomNumber === `UI-${prefix}`); assert.ok(browserComplaint);
      await login("warden"); await navigate("/warden/complaints"); await until(`document.body.innerText.includes(${JSON.stringify(`UI-${prefix}`)})`); await click("View details", region(`UI-${prefix}`)); await until("document.body.innerText.includes('Start complaint')"); await click("Start complaint"); await until("!!document.querySelector('#warden-outcome')"); await type("#warden-outcome", "Fixed through browser"); await click("Resolve complaint"); await until("document.body.innerText.includes('Fixed through browser')"); await screenshot("browser-warden-resolved");
    });
    await step("browser: weekly menu draft, all 21 form entries and publish button", async () => {
      await login("kitchen"); await navigate("/kitchen/menus");
      const week = new Date(`${mealDate}T00:00:00Z`); week.setUTCDate(week.getUTCDate() + 14);
      await change("main input[type=date]", week.toISOString().slice(0, 10)); await until("document.body.innerText.includes('Create draft')"); await click("Create draft"); await until("document.querySelectorAll('input[name$=\":name\"]').length===21");
      await evaluate("document.querySelectorAll('input[name$=\":name\"]').forEach((e,i)=>{e.value='Browser meal '+i;e.dispatchEvent(new Event('input',{bubbles:true}))})");
      await click("Save and publish"); await until("document.body.innerText.includes('Menu published.')"); await screenshot("browser-menu-published");
    });
    await step("browser: Student meal reservation and collection notice", async () => {
      await api("warden", "POST", "/api/warden/meal-approvals", { date: mealDate, mealType: "LUNCH", studentId: accounts.s1.id });
      await login("s1"); await navigate("/meals/arrangements"); await change("main input[type=date]", mealDate); await until("!!document.querySelector('main select')"); await change("main select", "LUNCH"); await until("document.body.innerText.includes('Reserve this meal')"); await click("Reserve this meal"); await until("document.body.innerText.includes('Reservation confirmed. Ticket')"); await type("textarea[name=explanation]", "University class runs late"); await click("Send collection notice"); await until("document.body.innerText.includes('Collection notice sent to Kitchen Staff.')");
    });
    await step("browser: Kitchen allocation and Warden final audit", async () => {
      await login("kitchen"); await navigate("/kitchen/portion-logs"); await change("main input[type=date]", mealDate); await until("!!document.querySelector('input[name=portionCount]')"); await type("input[name=portionCount]", "12"); await click("Log allocation"); await until("document.body.innerText.includes('Portion allocation logged.')");
      await login("warden"); await navigate("/warden/portion-logs"); await change("main input[type=date]", mealDate); await until("!!document.querySelector('input[name=observedPortions]')"); await type("input[name=observedPortions]", "12"); await click("Record final audit"); await until("document.body.innerText.includes('Audit passed.')");
    });
    await step("browser: laundry selectors, reserve and cancellation", async () => {
      await login("s1"); await navigate("/laundry"); await until("!!document.querySelector('main input[type=date]')"); const date = new Date(Date.now() + 86400000 + 5 * 3600000).toISOString().slice(0, 10); await change("main input[type=date]", date); await until("document.body.innerText.includes('Reserve slot')"); await click("Reserve slot"); await until("document.body.innerText.includes('Laundry reservation confirmed.')"); await until("[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Cancel reservation')"); await click("Cancel reservation"); await until("document.body.innerText.includes('Reservation cancelled.')");
    });
    const browserItem = `Browser found ${prefix}`;
    await step("browser: multipart report, actual photo file, on-demand image and ownership claim", async () => {
      await login("s1"); await navigate("/lost-found"); await change("select[name=itemType]", "FOUND"); await type("input[name=title]", browserItem); await type("input[name=location]", "Library"); await type("textarea[name=description]", "Native file upload fixture"); await change("input[name=eventDate]", new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10));
      const photo = join(directory, "browser-photo.png"); writeFileSync(photo, await sharp({ create: { width: 12, height: 12, channels: 3, background: "green" } }).png().toBuffer());
      const doc = await send("DOM.getDocument"); const input = await send("DOM.querySelector", { nodeId: doc.root.nodeId, selector: "input[type=file]" }); await send("DOM.setFileInputFiles", { nodeId: input.nodeId, files: [photo] }); await click("Submit report"); await until("document.body.innerText.includes('Report submitted.')");
      await login("s2"); await navigate("/lost-found"); await type("input[name=search]", browserItem); await click("Search"); await until(`!!(${region(browserItem)})`); await click("View details", region(browserItem)); await until("document.body.innerText.includes('View photo 1')"); await click("View photo 1"); await until("!!document.querySelector('section[aria-label=\"Report details\"] img')?.naturalWidth"); await type('section[aria-label="Report details"] textarea[name=description]', "Ownership evidence fixture"); await click("Submit claim"); await until("document.body.innerText.includes('Claim submitted.')");
    });
    await step("browser: designated Warden claim approval and physical handover", async () => {
      await login("warden"); await navigate("/warden/lost-found"); await until(`!!(${region(browserItem)})`); await click("Approve claim", region(browserItem)); await until(`!!(${region(browserItem)})?.textContent.includes('Record handover')`); await click("Record handover", region(browserItem)); await until("document.body.innerText.includes('Handover recorded.')");
    });
    await step("browser: responsibilities propose and Warden distribute form", async () => {
      await login("s1"); await navigate("/responsibilities"); await until("!!document.querySelector('main details')"); await evaluate("document.querySelector('main details').open=true"); await type("input[name=title]", `Browser duty ${prefix}`); await type("textarea[name=description]", "Browser duty proposal"); await change("input[name=dueAt]", `${mealDate}T20:00`); await click("Propose duty"); await until(`document.body.innerText.includes(${JSON.stringify(`Browser duty ${prefix}`)})`);
      await login("warden"); await navigate("/responsibilities"); await until(`!!(${region(`Browser duty ${prefix}`)})`); await evaluate(`(${region(`Browser duty ${prefix}`)}).querySelector('details').open=true`);
      const article = region(`Browser duty ${prefix}`); await evaluate(`(()=>{const a=${article};const e=a.querySelector('input[name=acceptanceDeadline]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(`${mealDate}T10:00`)});a.querySelectorAll('input[name=assignees]').forEach(e=>e.checked=true);a.querySelector('form').requestSubmit()})()`); await until("document.body.innerText.includes('Saved.')");
    });
    await step("browser: rapid schedule day changes must not show stale results", async () => {
      for (const [date, title] of [["2030-02-10", "Race day A"], ["2030-02-11", "Race day B"]]) await api("s1", "POST", "/api/schedules", { title: `${title} ${prefix}`, startAt: `${date}T05:00:00Z`, endAt: `${date}T06:00:00Z` }, 201);
      await login("s1"); await navigate("/schedule"); await evaluate("(()=>{const send=window.fetch;window.__auditDelivered=0;window.fetch=async(...a)=>{const r=await send(...a);if(String(a[0]).includes('date=2030-02-10'))await new Promise(done=>setTimeout(done,700));if(String(a[0]).includes('date=2030-02-1'))window.__auditDelivered++;return r;}})()"); await change("#schedule-date", "2030-02-10"); await wait(100); await change("#schedule-date", "2030-02-11"); await until("window.__auditDelivered===2 && !document.body.innerText.includes('Loading your schedule')"); await wait(100);
      assert.ok(await evaluate(`document.body.innerText.includes(${JSON.stringify(`Race day B ${prefix}`)}) && !document.body.innerText.includes(${JSON.stringify(`Race day A ${prefix}`)})`), "Older schedule response overwrote the selected day's results");
    });
    await step("browser: rapid Warden status filters must not show stale results", async () => {
      const input = { category: "Water", description: "Response ordering fixture", urgencyFlag: false };
      await api("s1", "POST", "/api/complaints", { ...input, roomNumber: `RACE-P-${prefix}` }, 201);
      const active = (await api("s1", "POST", "/api/complaints", { ...input, roomNumber: `RACE-I-${prefix}` }, 201)).complaint; await api("warden", "POST", `/api/warden/complaints/${active.id}/start`);
      await login("warden"); await navigate("/warden/complaints"); await until("!document.body.innerText.includes('Loading complaints')"); await evaluate("(()=>{const send=window.fetch;window.__auditDelivered=0;window.fetch=async(...a)=>{const r=await send(...a);if(String(a[0]).includes('status=Pending'))await new Promise(done=>setTimeout(done,700));if(String(a[0]).includes('status='))window.__auditDelivered++;return r;}})()"); await change("#warden-status-filter", "Pending"); await wait(100); await change("#warden-status-filter", "In Progress"); await until("window.__auditDelivered===2 && !document.body.innerText.includes('Loading complaints')"); await wait(100);
      assert.ok(await evaluate(`document.body.innerText.includes(${JSON.stringify(`RACE-I-${prefix}`)}) && !document.body.innerText.includes(${JSON.stringify(`RACE-P-${prefix}`)})`), "Older complaint response overwrote the selected filter's results");
    });
    await step("browser: rapid Warden detail selection must retain the last selected complaint", async () => {
      const a = (await api("s1", "POST", "/api/complaints", { category: "Water", description: "Detail response ordering", urgencyFlag: false, roomNumber: `DETAIL-A-${prefix}` }, 201)).complaint;
      const b = (await api("s1", "POST", "/api/complaints", { category: "Water", description: "Detail response ordering", urgencyFlag: false, roomNumber: `DETAIL-B-${prefix}` }, 201)).complaint;
      await login("warden"); await navigate("/warden/complaints"); await until(`!!(${region(`DETAIL-A-${prefix}`)})`);
      await evaluate(`(()=>{const send=window.fetch;window.__auditDelivered=0;window.fetch=async(...args)=>{const r=await send(...args);if(String(args[0]).endsWith(${JSON.stringify(a.id)}))await new Promise(done=>setTimeout(done,700));if([${JSON.stringify(a.id)},${JSON.stringify(b.id)}].some(id=>String(args[0]).endsWith(id)))window.__auditDelivered++;return r;}})()`);
      await click("View details", region(`DETAIL-A-${prefix}`)); await wait(100); await click("View details", region(`DETAIL-B-${prefix}`)); await until("window.__auditDelivered===2 && !document.body.innerText.includes('Loading complaint detail')"); await wait(100);
      assert.ok(await evaluate(`document.querySelector('aside[aria-label="Complaint details"]').textContent.includes(${JSON.stringify(b.id)})`), "Older complaint detail response replaced the latest selection");
    });
    await step("browser: all existing pages, all four roles, mobile navigation and uncaught runtime errors", async () => {
      const pages = { s1: ["/", "/schedule", "/responsibilities", "/complaints", "/meals/menu", "/meals/arrangements", "/laundry", "/lost-found", "/notifications"], warden: ["/", "/room-management", "/responsibilities", "/warden/responsibility-assistance", "/warden/complaints", "/warden/meal-arrangements", "/warden/portion-logs", "/warden/lost-found", "/notifications"], kitchen: ["/", "/kitchen/menus", "/kitchen/meal-arrangements", "/kitchen/portion-logs", "/notifications"], manager: ["/", "/manager/complaints", "/manager/meal-collection-windows", "/room-management", "/responsibilities", "/notifications"] };
      for (const [actor, routes] of Object.entries(pages)) { await login(actor); for (const route of routes) { await navigate(route); await until("!document.querySelector('main [role=status]')?.textContent.startsWith('Loading')"); assert.equal(await evaluate("document.querySelectorAll('main h1').length"), 1, `${actor} ${route} heading`); } await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: false }); await click("Open navigation"); assert.ok(await evaluate("document.querySelector('.shell-menu-button').getAttribute('aria-expanded')==='true'")); await screenshot(`mobile-${actor}`); await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" }); await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape" }); await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false }); }
      assert.deepEqual(errors, []); assert.deepEqual(failedRequests, []);
    });
    await step("browser: actual logout clears authentication", async () => {
      await login("s1"); await click("Sign out"); await until("location.pathname==='/login'");
      assert.equal(await evaluate("fetch('/api/schedules').then(r=>r.status)"), 401);
    });
    await recordStep("browser: no uncaught exceptions, unexpected server errors or console errors", async () => {
      assert.deepEqual(errors, []); assert.deepEqual(failedRequests, []);
      assert.deepEqual(consoleMessages.filter(message => message.type === "error"), []);
    });
    writeFileSync(join(directory, "browser-events.json"), JSON.stringify({ errors, failedRequests, consoleMessages }, null, 2));
  } finally {
    if (socket) { try { await send("Browser.close"); } catch {} }
    if (chrome.pid) { try { if (process.platform === "win32") execFileSync("taskkill", ["/PID", String(chrome.pid), "/T", "/F"], { stdio: "ignore" }); else chrome.kill(); } catch {} }
  }
}
