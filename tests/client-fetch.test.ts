import assert from "node:assert/strict";
import test from "node:test";
import { fetchWithTimeout, ClientRequestTimeoutError, apiFailureState } from "../src/shared/api/client-fetch.ts";

test("a stalled client request rejects with a recoverable timeout and original cause", async () => {
  const original = globalThis.fetch;
  const keepAlive = setTimeout(() => {}, 1000);
  const cause = new Error("transport aborted");
  globalThis.fetch = async (_input, options) => new Promise((_resolve, reject) => {
    options!.signal!.addEventListener("abort", () => reject(cause), { once: true });
  });
  try {
    await assert.rejects(fetchWithTimeout("http://localhost/test", {}, 10), error => {
      assert.ok(error instanceof ClientRequestTimeoutError);
      assert.equal(error.cause, cause);
      assert.match(error.message, /Refresh.*completed/);
      return true;
    });
  } finally { clearTimeout(keepAlive); globalThis.fetch = original; }
});

test("caller cancellation stays cancellation and never becomes a timeout", async () => {
  const original = globalThis.fetch;
  const controller = new AbortController();
  const reason = new Error("page left");
  globalThis.fetch = async (_input, options) => new Promise((_resolve, reject) => {
    options!.signal!.addEventListener("abort", () => reject(reason), { once: true });
  });
  try {
    const request = fetchWithTimeout("http://localhost/test", { signal: controller.signal }, 1000);
    controller.abort(reason); await assert.rejects(request, error => error === reason);
  } finally { globalThis.fetch = original; }
});

test("real HTTP failures remain failures with request method, body and headers preserved", async () => {
  const original = globalThis.fetch;
  const response = new Response('{"error":{"code":"INTERNAL_ERROR"}}', { status: 500 });
  globalThis.fetch = async (input, options) => {
    assert.equal(input, "/api/example"); assert.equal(options!.method, "POST");
    assert.equal(options!.body, '{"requestId":"same"}'); assert.deepEqual(options!.headers, { "content-type": "application/json" });
    assert.ok(options!.signal instanceof AbortSignal); return response;
  };
  try {
    const actual = await fetchWithTimeout("/api/example", { method: "POST", body: '{"requestId":"same"}', headers: { "content-type": "application/json" } });
    assert.equal(actual, response); assert.equal(actual.ok, false); assert.equal(actual.status, 500);
  } finally { globalThis.fetch = original; }
});

test("expired sessions are distinct from validation and network failures", () => {
  assert.equal(apiFailureState("AUTHENTICATION_FAILED"), "authentication-error");
  assert.equal(apiFailureState("VALIDATION_ERROR"), "validation-error");
  assert.equal(apiFailureState("INTERNAL_ERROR"), "network-error");
});
