// Negative integration probe only. Never connects to the shared database.
import assert from "node:assert/strict";
process.env.DATABASE_URL = "postgresql://failure-test:synthetic@127.0.0.1:9/unreachable?connect_timeout=1&pool_timeout=1";
let input = ""; for await (const chunk of process.stdin) input += chunk;
const { userId, token, base } = JSON.parse(input);
assert.ok(typeof userId === "string" && typeof token === "string");
const diagnostics = [], rejections = [];
const original = console.error;
console.error = (...values) => diagnostics.push(values);
process.on("unhandledRejection", reason => rejections.push(reason));
const { NextRequest } = await import("next/server.js");
const { createAuthMiddleware } = await import("../src/middleware.ts");
const { GET } = await import("../src/app/api/schedules/route.ts");
const { prisma } = await import("../src/data/database/prisma.ts");
try {
  const responses = [
    await createAuthMiddleware()(new NextRequest(base + "/api/schedules", { headers: { cookie: `auth_token=${token}` } })),
    await GET(new Request(base + "/api/schedules?date=2099-01-01", { headers: { "x-auth-user-id": userId, "x-auth-role": "STUDENT" } })),
  ];
  for (const response of responses) {
    assert.equal(response.status, 500); const body = await response.json();
    assert.equal(body.error.code, "INTERNAL_ERROR"); assert.equal(body.data, undefined);
    assert.ok(!JSON.stringify(body).includes("failure-test"));
  }
  await new Promise(done => setTimeout(done, 50)); assert.equal(rejections.length, 0);
  const log = JSON.stringify(diagnostics);
  // Prisma initialization failures do not always supply an errorCode.
  assert.equal(diagnostics.length, 2);
  assert.ok(diagnostics.every(entry => entry[0] === "Unexpected API failure" && entry[1].type === "PrismaClientInitializationError"));
  assert.ok(!log.includes(token)); assert.ok(!log.includes("synthetic@"));
  console.log(JSON.stringify({ statuses: responses.map(r => r.status), genericErrorBodies: true, databaseDiagnosticLogged: true, credentialLeak: false, unhandledRejections: 0 }));
} finally { console.error = original; await prisma.$disconnect(); }
