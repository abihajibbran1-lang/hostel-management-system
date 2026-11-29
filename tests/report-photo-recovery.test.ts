import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import { isValidElement, type ReactElement } from "react";
import { transpileModule, ModuleKind, JsxEmit } from "typescript";

function find(node: unknown, type: string): ReactElement<Record<string, unknown>> | undefined {
  if (Array.isArray(node)) return node.map(child => find(child, type)).find(Boolean);
  if (!isValidElement<{ children?: unknown }>(node)) return undefined;
  return node.type === type ? node as ReactElement<Record<string, unknown>> : find(node.props.children, type);
}

test("a failed private image displays recovery guidance and retries metadata instead of remaining broken", async () => {
  const source = readFileSync(new URL("../src/components/lost-found/lost-found.tsx", import.meta.url), "utf8") + "\nexport { ReportPhoto };";
  const compiled = transpileModule(source, { compilerOptions: { module: ModuleKind.CommonJS, jsx: JsxEmit.ReactJSX } }).outputText;
  const require = createRequire(import.meta.url), states: unknown[] = [];
  let index = 0, requests = 0;
  const componentModule = { exports: {} as { ReportPhoto: (props: object) => unknown } };
  runInNewContext(compiled, {
    exports: componentModule.exports, module: componentModule,
    require(name: string) {
      if (name === "react") return { useEffect: () => {}, useState(initial: unknown) { const i = index++; if (!(i in states)) states[i] = initial; return [states[i], (value: unknown) => { states[i] = value; }]; } };
      if (name.endsWith("lost-found-request")) return { request: async () => { requests++; return { url: "https://images.invalid/private.png" }; } };
      if (name.endsWith("claim-form")) return { ClaimForm: () => null };
      if (name.endsWith("claim-list")) return { ClaimList: () => null };
      return require(name);
    },
  });
  const render = () => { index = 0; return componentModule.exports.ReportPhoto({ itemId: "own-item", id: "own-image", index: 1 }); };
  (find(render(), "button")!.props.onClick as () => void)(); await new Promise(done => setImmediate(done));
  const image = find(render(), "img"); assert.ok(image); assert.equal(typeof image.props.onError, "function");
  (image.props.onError as () => void)(); const failed = render();
  assert.equal(find(failed, "img"), undefined); assert.match(String(find(failed, "p")!.props.children), /could not be loaded/);
  (find(failed, "button")!.props.onClick as () => void)(); await new Promise(done => setImmediate(done));
  assert.ok(find(render(), "img")); assert.equal(requests, 2);
});
