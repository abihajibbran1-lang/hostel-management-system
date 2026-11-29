import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { isValidElement, type ReactElement } from "react";
import { transpileModule, ModuleKind, JsxEmit } from "typescript";
import * as scheduleTime from "../src/business/modules/schedules/personal-schedule-time.ts";
import * as clientFetch from "../src/shared/api/client-fetch.ts";

type FieldProps = { id?: string; children?: unknown; onChange?: (event: unknown) => void };

function findField(node: unknown, id: string): ReactElement<FieldProps> | undefined {
  if (Array.isArray(node)) {
    return node.map((child) => findField(child, id)).find(Boolean);
  }
  if (!isValidElement<FieldProps>(node)) return undefined;
  return node.props.id === id ? node : findField(node.props.children, id);
}

test("schedule fields retain their values when React defers updates past the change event", () => {
  const source = readFileSync(new URL("../src/components/schedules/personal-schedule.tsx", import.meta.url), "utf8");
  const compiled = transpileModule(source, {
    compilerOptions: { module: ModuleKind.CommonJS, jsx: JsxEmit.ReactJSX },
  }).outputText;
  const require = createRequire(import.meta.url);
  const deferred: (() => void)[] = [];
  const states: unknown[] = [];
  const componentModule = { exports: {} as { PersonalSchedule: () => unknown } };

  // Run the actual component handlers, but hold functional state updates until
  // the event has ended. Effects stay disabled: this regression needs no API.
  runInNewContext(compiled, {
    exports: componentModule.exports,
    module: componentModule,
    require(name: string) {
      if (name.endsWith("client-fetch.ts")) return clientFetch;
      if (name === "react") return {
        useState(initial: unknown) {
          const index = states.length;
          states.push(typeof initial === "function" ? initial() : initial);
          return [states[index], (update: unknown) => deferred.push(() => {
            states[index] = typeof update === "function" ? update(states[index]) : update;
          })];
        },
        useCallback: (callback: unknown) => callback,
        useEffect: () => {},
        useRef: (initial: unknown) => ({ current: initial }),
      };
      if (name.endsWith("personal-schedule-time.ts")) return scheduleTime;
      if (name.endsWith("personal-schedule-view.ts")) return { PersonalScheduleView: () => null };
      return require(name);
    },
  });

  const tree = componentModule.exports.PersonalSchedule();
  const changes = {
    title: "Study session",
    description: "Review notes",
    start: "2026-11-29T15:00",
    end: "2026-11-29T16:00",
  };
  for (const [field, value] of Object.entries(changes)) {
    const input = findField(tree, `schedule-${field}`);
    assert.ok(input?.props.onChange, `Missing change handler for ${field}`);
    const event: { currentTarget: { value: string } | null } = { currentTarget: { value } };
    input.props.onChange(event);
    event.currentTarget = null;
  }
  assert.doesNotThrow(() => deferred.forEach((update) => update()));
  const form = states.find((state) => typeof state === "object" && state !== null && "startAt" in state);
  assert.ok(form);
  assert.equal(JSON.stringify(form), JSON.stringify({
    title: changes.title, description: changes.description,
    startAt: changes.start, endAt: changes.end,
  }));
});
