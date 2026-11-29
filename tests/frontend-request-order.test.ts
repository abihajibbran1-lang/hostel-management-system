import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { transpileModule, ModuleKind, JsxEmit } from "typescript";
import * as scheduleTime from "../src/business/modules/schedules/personal-schedule-time.ts";
import * as clientFetch from "../src/shared/api/client-fetch.ts";

function mount(file: string, exportName: string) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8");
  const compiled = transpileModule(source, {
    compilerOptions: { module: ModuleKind.CommonJS, jsx: JsxEmit.ReactJSX },
  }).outputText;
  const require = createRequire(import.meta.url);
  const states: unknown[] = [], refs: { current: unknown }[] = [];
  const effects: (() => void)[] = [];
  const requests: { resolve: (response: unknown) => void; reject: (reason: Error) => void }[] = [];
  let stateIndex = 0, refIndex = 0;
  const fetch = () => new Promise((resolve, reject) => requests.push({ resolve, reject }));
  const componentModule = { exports: {} as Record<string, (props: object) => unknown> };
  runInNewContext(compiled, {
    exports: componentModule.exports, module: componentModule, URLSearchParams,
    fetch,
    require(name: string) {
      if (name.endsWith("client-fetch.ts")) return { ...clientFetch, fetchWithTimeout: fetch };
      if (name === "react") return {
        useState(initial: unknown) {
          const index = stateIndex++;
          if (!(index in states)) states[index] = typeof initial === "function" ? initial() : initial;
          return [states[index], (update: unknown) => {
            states[index] = typeof update === "function" ? update(states[index]) : update;
          }];
        },
        useRef(initial: unknown) { const index = refIndex++; return refs[index] ??= { current: initial }; },
        useCallback: (callback: unknown) => callback,
        useEffect: (effect: () => void) => effects.push(effect),
      };
      if (name.endsWith("personal-schedule-time.ts")) return scheduleTime;
      if (name.endsWith("personal-schedule-view.ts")) return { PersonalScheduleView: () => null };
      if (name.endsWith("warden-complaint-view.ts")) return { WardenComplaintView: () => null };
      return require(name);
    },
  });
  function render() { stateIndex = 0; refIndex = 0; effects.length = 0; return componentModule.exports[exportName]({}); }
  return { render, effects, requests, states };
}

test("Warden detail selection ignores an older detail response", async () => {
  const h = mount("../src/components/complaints/warden-complaint-queue.tsx", "WardenComplaintQueue");
  const view = h.render() as { props: { onSelect: (id: string) => void } };
  view.props.onSelect("old"); view.props.onSelect("latest");
  for (const index of [1, 0]) {
    h.requests[index].resolve({ ok: true, json: async () => ({ data: { complaint: { id: index ? "latest" : "old" } } }) });
    await new Promise(done => setImmediate(done));
  }
  assert.equal((h.states[5] as { id: string }).id, "latest");
});

test("Warden action completion does not replace a newly selected complaint", async () => {
  const h = mount("../src/components/complaints/warden-complaint-queue.tsx", "WardenComplaintQueue");
  type View = { props: { onSelect: (id: string) => void; onStart: () => void } };
  (h.render() as View).props.onSelect("old");
  h.requests[0].resolve({ ok: true, json: async () => ({ data: { complaint: { id: "old", status: "Pending" } } }) });
  await new Promise(done => setImmediate(done));
  const view = h.render() as View;
  view.props.onStart(); view.props.onSelect("latest");
  h.requests[2].resolve({ ok: true, json: async () => ({ data: { complaint: { id: "latest" } } }) });
  await new Promise(done => setImmediate(done));
  h.requests[1].resolve({ ok: true, json: async () => ({ data: { complaint: { id: "old", status: "In Progress" } } }) });
  await new Promise(done => setImmediate(done));
  assert.equal((h.states[5] as { id: string }).id, "latest");
});

for (const [name, file, component, listIndex, stateIndex] of [
  ["schedule days", "../src/components/schedules/personal-schedule.tsx", "PersonalSchedule", 1, 2],
  ["Warden complaint filters", "../src/components/complaints/warden-complaint-queue.tsx", "WardenComplaintQueue", 0, 2],
] as const) {
  for (const staleFailure of [false, true]) {
    test(`${name}: a late ${staleFailure ? "failure" : "success"} cannot replace the latest results`, async () => {
      const harness = mount(file, component);
      harness.render(); harness.effects[0]();
      harness.render(); harness.effects[0]();
      const records = [{ id: "latest", title: "Current selection" }];
      const key = component === "PersonalSchedule" ? "schedules" : "complaints";
      harness.requests[1].resolve({ ok: true, json: async () => ({ data: { [key]: records } }) });
      await new Promise(done => setImmediate(done));
      if (staleFailure) harness.requests[0].reject(new Error("Old request failed"));
      else harness.requests[0].resolve({ ok: true, json: async () => ({ data: { [key]: [{ id: "stale" }] } }) });
      await new Promise(done => setImmediate(done));
      assert.equal(JSON.stringify(harness.states[listIndex]), JSON.stringify(records));
      assert.equal(harness.states[stateIndex], "ready");
    });
  }
}
