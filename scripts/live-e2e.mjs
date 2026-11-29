// Explicitly opt-in: uses the ALREADY RUNNING development app/worker and real backend.
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import { PrismaClient } from "@prisma/client";
import { runWorkflows } from "./live-e2e-workflows.mjs";

if (process.env.LIVE_E2E_CONFIRM_SHARED_DEV !== "1") throw Error("Explicitly set LIVE_E2E_CONFIRM_SHARED_DEV=1 for authorized synthetic development tests.");
const base = "http://localhost:3001";
const directory = process.env.LIVE_E2E_RUN_DIR || mkdtempSync(join(tmpdir(), "hms-live-e2e-"));
const stateFile = join(directory, "private-state.json");
const state = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, "utf8")) : { prefix: `E2E-${randomUUID().slice(0, 8)}`, accounts: {}, results: [], network: [], errors: [], console: [], fixtureIds: {} };
const logs = ["logs/dev.log", "logs/worker.log"];
state.logOffsets ??= Object.fromEntries(logs.filter(existsSync).map(path => [path, readFileSync(path).length]));
state.logChecks ??= [];
const db = new PrismaClient();
state.runs ??= [];
const currentRun = { startedAt: new Date().toISOString(), networkOffset: state.network.length, errorOffset: state.errors.length, consoleOffset: state.console.length, resultOffset: state.results.length };
state.runs.push(currentRun);
state.currentRun = currentRun;
let chrome, socket, sequence = 0;
const pending = new Map(), requests = new Map();
const protocolListeners = new Set();
const sleep = ms => new Promise(done => setTimeout(done, ms));
const safe = value => String(value).replace(/(https?:\/\/[^\s?]+)\?[^\s]+/g, "$1?[redacted]");
const persist = () => {
  for (const path of logs.filter(existsSync)) {
    const content = readFileSync(path);
    const chunk = content.subarray(state.logOffsets[path] ?? content.length).toString("utf8");
    state.logChecks.push({ path, at: new Date().toISOString(), bytes: Buffer.byteLength(chunk), errorMarkers: [...chunk.matchAll(/Internal Server Error|PrismaClient\w*Error|Worker polling failed|TypeError|ReferenceError|ENOENT|\s500\s/g)].map(m => m[0].trim()) });
    state.logOffsets[path] = content.length;
  }
  writeFileSync(stateFile, JSON.stringify(state, null, 2));
  writeFileSync(join(directory, "report.json"), JSON.stringify({ prefix: state.prefix, results: state.results, runs: state.runs, network: state.network, errors: state.errors, console: state.console, fixtureIds: state.fixtureIds, logChecks: state.logChecks, storageEvidence: state.storageEvidence }, null, 2));
};
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++sequence;
  const timer = setTimeout(() => { pending.delete(id); reject(Error(`CDP timeout: ${method}`)); }, 45000);
  pending.set(id, { resolve: r => { clearTimeout(timer); resolve(r); }, reject: e => { clearTimeout(timer); reject(e); } });
  socket.send(JSON.stringify({ id, method, params }));
});
async function evaluate(expression) {
  const response = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (response.exceptionDetails) throw Error(safe(response.exceptionDetails.exception?.description || response.exceptionDetails.text));
  return response.result.value;
}
async function until(expression, timeout = 45000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) { if (await evaluate(expression)) return; await sleep(120); }
  throw Error(`Browser timeout: ${expression.slice(0, 180)}`);
}
async function navigate(path) {
  await send("Page.navigate", { url: base + path });
  await until(`location.pathname===${JSON.stringify(path.split("?")[0])} && !!document.querySelector('main')`);
  await until("[...document.querySelectorAll('main input,main select,main textarea,main button,main form')].every(e=>Object.keys(e).some(k=>k.startsWith('__reactFiber$')))");
}
async function click(label, root = "document") {
  const expression = `(()=>{const r=${root};return r&&[...r.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)}&&!b.disabled&&Object.keys(b).some(k=>k.startsWith('__reactFiber$')))})()`;
  await until(`(()=>{const button=${expression};if(!button)return false;button.click();return true})()`);
}
async function input(selector, value) {
  await until(`(()=>{const field=document.querySelector(${JSON.stringify(selector)});if(!field||field.disabled)return false;field.focus();return true})()`);
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "a", code: "KeyA", modifiers: 2, windowsVirtualKeyCode: 65 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "a", code: "KeyA", modifiers: 2, windowsVirtualKeyCode: 65 });
  await send("Input.insertText", { text: String(value) });
}
async function change(selector, value) {
  await until(`!!document.querySelector(${JSON.stringify(selector)})&&!document.querySelector(${JSON.stringify(selector)}).disabled`);
  await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});Object.getOwnPropertyDescriptor(e.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
}
async function check(selector, checked = true) {
  await until(`!!document.querySelector(${JSON.stringify(selector)})`);
  await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(e.checked!==${checked})e.click()})()`);
}
async function login(actor) {
  const account = state.accounts[actor]; if (!account) throw new Blocked(`Missing authorized credentials for ${actor}`);
  await send("Network.clearBrowserCookies"); await navigate("/login");
  await until("(()=>{const f=document.querySelector('form');return Object.keys(f).some(k=>k.startsWith('__reactProps$')&&typeof f[k].onSubmit==='function')})()");
  await input("input[name=email]", account.email); await input("input[name=password]", account.password); await click("Sign in");
  await until("location.pathname==='/'&&!!document.querySelector('.app-shell')");
  await until("(()=>{const b=document.querySelector('.shell-sign-out');return b&&Object.keys(b).some(k=>k.startsWith('__reactProps$')&&typeof b[k].onClick==='function')})()");
}
async function screenshot(name) {
  const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  writeFileSync(join(directory, name + ".png"), Buffer.from(shot.data, "base64"));
}
class Blocked extends Error {}
async function step(name, run) {
  const filter = process.env.LIVE_E2E_CASE;
  if (filter && !filter.split("|").some(part => name.includes(part))) return;
  if (!filter && state.results.findLast(r => r.name === name)?.status === "passed" && !name.startsWith("Runtime signals:")) return;
  const start = Date.now(), before = state.network.length;
  try { await run(); state.results.push({ name, status: "passed", durationMs: Date.now() - start, requests: state.network.length - before }); console.log(`PASS ${name}`); }
  catch (error) {
    const label = `${state.results.length}-${name.replace(/[^a-z0-9]+/gi, "-").slice(0, 85)}`;
    try { await screenshot(label); writeFileSync(join(directory, label + ".txt"), await evaluate("document.body.innerText")); } catch {}
    state.results.push({ name, status: error instanceof Blocked ? "blocked" : "failed", error: safe(error.message), durationMs: Date.now() - start });
    console.log(`${error instanceof Blocked ? "BLOCKED" : "FAIL"} ${name}: ${safe(error.message).slice(0, 400)}`);
  }
  persist();
}
const form = heading => `[...document.querySelectorAll('main form')].find(f=>[...f.querySelectorAll('h2,h3')].some(h=>h.textContent===${JSON.stringify(heading)}))`;
const region = text => `[...document.querySelectorAll('main article,main li')].find(e=>e.textContent.includes(${JSON.stringify(text)}))`;
async function fieldIn(root, name, value) {
  await until(`!!(${root})?.querySelector('[name="${name}"]')`);
  const marker = `field-${randomUUID()}`;
  await evaluate(`(${root}).querySelector('[name="${name}"]').setAttribute('data-e2e',${JSON.stringify(marker)})`);
  await input(`[data-e2e="${marker}"]`, value);
}
async function selectIn(root, name, value) {
  await until(`!!(${root})?.querySelector('[name="${name}"]')`);
  const marker = `field-${randomUUID()}`;
  await evaluate(`(${root}).querySelector('[name="${name}"]').setAttribute('data-e2e',${JSON.stringify(marker)})`);
  await change(`[data-e2e="${marker}"]`, value);
}
async function get(path, expected = 200) {
  const result = await evaluate(`fetch(${JSON.stringify(path)},{cache:'no-store'}).then(async r=>({status:r.status,body:await r.json()}))`);
  assert.equal(result.status, expected); return result.body.data;
}
async function recordId(key, value) { state.fixtureIds[key] = value; persist(); }
const karachi = date => new Date(+date + 5 * 3600000).toISOString().slice(0, 16);

try {
  assert.equal((await fetch(base + "/login")).status, 200);
  if (!Object.keys(state.accounts).length) {
    for (const [name, role] of Object.entries({ studentA: "STUDENT", studentB: "STUDENT", outsider: "STUDENT", warden: "WARDEN", otherWarden: "WARDEN", manager: "MANAGER", kitchen: "KITCHEN_STAFF" })) {
      const password = `E2E-${randomUUID()}`;
      const user = await db.user.create({ data: { email: `${name.toLowerCase()}-${state.prefix.toLowerCase()}@example.invalid`, fullName: `${state.prefix} ${name}`, role, isActive: true, passwordHash: await bcrypt.hash(password, 10) } });
      state.accounts[name] = { id: user.id, email: user.email, password, synthetic: true };
    }
    persist();
  }
  if (process.env.LIVE_E2E_CREDENTIALS_FILE) {
    const accounts = JSON.parse(readFileSync(process.env.LIVE_E2E_CREDENTIALS_FILE, "utf8"));
    for (const [name, account] of Object.entries(accounts)) {
      const user = await db.user.findUnique({ where: { email: account.email } });
      if (!user?.isActive) throw Error(`Authorized ${name} account is not active`);
      state.accounts[name] = { ...account, id: user.id, synthetic: false };
    }
    persist();
  }
  console.log(`Live E2E evidence: ${directory}`);
  console.log(`Synthetic fixture prefix: ${state.prefix}; application and worker are reused.`);
  const executable = process.env.RUNTIME_AUDIT_CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
  chrome = spawn(executable, ["--headless=new", "--disable-gpu", "--no-first-run", "--disable-background-networking", "--remote-debugging-port=0", `--user-data-dir=${join(directory, "chrome")}`, "about:blank"], { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
  let output = "";
  const endpoint = await new Promise((resolve, reject) => { chrome.stderr.on("data", data => { output += data; const match = output.match(/DevTools listening on (ws:\/\/[^\s]+)/); if (match) resolve(match[1]); }); chrome.on("error", reject); setTimeout(() => reject(Error("Chrome startup timed out")), 15000).unref(); });
  const targets = await (await fetch(`http://${new URL(endpoint).host}/json/list`)).json();
  socket = new WebSocket(targets.find(t => t.type === "page").webSocketDebuggerUrl);
  await new Promise(done => socket.addEventListener("open", done));
  socket.addEventListener("message", event => {
    const result = JSON.parse(event.data);
    for (const listener of protocolListeners) listener(result);
    if (result.id && pending.has(result.id)) { const task = pending.get(result.id); pending.delete(result.id); result.error ? task.reject(Error(result.error.message)) : task.resolve(result.result); }
    if (result.method === "Runtime.exceptionThrown") state.errors.push(safe(result.params.exceptionDetails.exception?.description || result.params.exceptionDetails.text));
    if (result.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(result.params.type)) state.console.push({ type: result.params.type, args: result.params.args.map(a => safe(a.value ?? a.description)) });
    if (result.method === "Network.requestWillBeSent") { const p = result.params; const url = new URL(p.request.url); requests.set(p.requestId, { method: p.request.method, path: url.pathname, local: url.origin === base }); }
    if (result.method === "Network.responseReceived") { const p = result.params; const request = requests.get(p.requestId); if (request && (request.local || p.type === "Image")) state.network.push({ method: request.method, path: request.path, status: p.response.status, type: p.type, at: new Date().toISOString() }); }
    if (result.method === "Network.loadingFailed") { const p = result.params; const request = requests.get(p.requestId); if (request && !p.canceled) state.network.push({ method: request.method, path: request.path, error: safe(p.errorText), at: new Date().toISOString() }); }
  });
  await send("Page.enable"); await send("Runtime.enable"); await send("Network.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  persist();
  const context = { assert, db, state, base, directory, step, Blocked, send, evaluate, until, navigate, click, input, change, check, login, screenshot, form, region, fieldIn, selectIn, get, recordId, karachi, sleep, persist,
    subscribe(listener) { protocolListeners.add(listener); return () => protocolListeners.delete(listener); },
  };
  if (process.env.LIVE_E2E_SUITE === "failures") {
    const { runFailureChecks } = await import("./final-failure-checks.mjs"); await runFailureChecks(context);
  } else await runWorkflows(context);
} finally {
  persist();
  if (socket) { try { await send("Browser.close"); } catch {} }
  if (chrome?.pid) { try { execFileSync("taskkill", ["/PID", String(chrome.pid), "/T", "/F"], { stdio: "ignore" }); } catch {} }
  await db.$disconnect();
}
if ([...new Map(state.results.map(r => [r.name, r])).values()].some(r => r.status === "failed")) process.exitCode = 1;
