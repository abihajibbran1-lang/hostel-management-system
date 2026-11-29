import assert from "node:assert/strict";
import test from "node:test";
import { apiInternalError } from "../src/shared/api/response.ts";

test("API exceptions retain their safe database code while protecting diagnostic secrets", async () => {
  const original = console.error;
  const logs: unknown[][] = [];
  const error = Object.assign(new Error("postgresql://private-user:private-password@private-host/database token=private-token"), { code: "P1001" });
  console.error = (...args: unknown[]) => { logs.push(args); };
  try {
    const response = apiInternalError(error);
    assert.equal(response.status, 500);
    assert.equal((await response.json()).error.code, "INTERNAL_ERROR");
    const diagnostic = JSON.stringify(logs);
    assert.match(diagnostic, /P1001/); assert.doesNotMatch(diagnostic, /private-password|private-token|private-host/);
    assert.equal(logs.length, 1);
  } finally { console.error = original; }
});
