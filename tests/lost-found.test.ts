import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import sharp from "sharp";
import { lostFoundRequest } from "../src/app/api/lost-found/lost-found-handlers.ts";
import { encodeReportCursor, imageLimits, PhotoUploadUncertain, reportInput, reportQuery } from "../src/business/modules/lost-found/lost-found-contract.ts";
import { validatePhotos } from "../src/business/modules/lost-found/lost-found-images.ts";
import { createLostFoundService } from "../src/business/modules/lost-found/lost-found-service.ts";
import * as repository from "../src/data/repositories/lost-found/lost-found-repository.ts";
import { createLostFoundStorage, type LostFoundStorage } from "../src/data/storage/lost-found-storage.ts";

const student = randomUUID();
const date = new Date("2026-11-28T19:00:00Z");
const input = { itemType: "LOST", title: "Umbrella", description: "Synthetic blue umbrella", location: "Library", eventDate: "2026-11-29" } as const;
const pixels = sharp({ create: { width: 8, height: 8, channels: 3, background: "blue" } });

test("report and search contracts preserve date-only Karachi input and reject forged data", () => {
  assert.equal(reportInput(date).parse(input).eventDate, "2026-11-29");
  assert.equal(reportInput(new Date(date.valueOf() - 1)).safeParse(input).success, false);
  assert.equal(reportInput(date).safeParse({ ...input, eventDate: "2026-02-29" }).success, false);
  assert.equal(reportInput(date).safeParse({ ...input, title: " " }).success, false);
  assert.equal(reportInput(date).safeParse({ ...input, reportedBy: student }).success, false);
  assert.deepEqual(reportQuery.parse({ cursor: encodeReportCursor(student, date) }).cursor, { id: student, time: date.toISOString() });
  assert.equal(reportQuery.safeParse({ cursor: "nonsense" }).success, false);
});

test("photo validation decodes all approved formats and strips metadata", async () => {
  const files = await Promise.all((["jpeg", "png", "webp"] as const).map(async (format) => {
    const original = await pixels.clone().withMetadata({ exif: { IFD0: { Artist: "Fixture metadata" } } }).toFormat(format).toBuffer();
    assert.ok((await sharp(original).metadata()).exif);
    return new File([new Uint8Array(original)], `synthetic.${format}`, { type: `image/${format}` });
  }));
  const result = await validatePhotos(files);
  assert.deepEqual(result.map((photo) => photo.extension), ["jpeg", "png", "webp"]);
  for (const photo of result) assert.equal((await sharp(photo.bytes).metadata()).exif, undefined);
});

test("photo validation rejects unsupported, spoofed, corrupt, oversized and excess files", async () => {
  const png = new Uint8Array(await pixels.clone().png().toBuffer());
  const valid = new File([png], "fixture.png", { type: "image/png" });
  for (const photos of [
    [new File([png], "wrong.bmp", { type: "image/bmp" })],
    [new File([png], "wrong.jpg", { type: "image/jpeg" })],
    [new File([png.slice(0, 20)], "corrupt.png", { type: "image/png" })],
    [new File([new Uint8Array(imageLimits.bytes + 1)], "oversize.png", { type: "image/png" })],
    [valid, valid, valid, valid],
    ["not a file"],
  ]) await assert.rejects(validatePhotos(photos), { name: "ZodError" });
});

test("routes deny anonymous, staff and cross-origin requests and reject duplicate multipart fields", async () => {
  const url = "http://localhost/api/lost-found/items";
  const signed = { "x-auth-user-id": student, "x-auth-role": "STUDENT" };
  assert.equal((await lostFoundRequest(new Request(url), "search")).status, 401);
  assert.equal((await lostFoundRequest(new Request(url, { headers: { ...signed, "x-auth-role": "WARDEN" } }), "search")).status, 403);
  assert.equal((await lostFoundRequest(new Request(url, {
    method: "POST", headers: { ...signed, origin: "http://elsewhere.test" },
  }), "create")).status, 403);
  assert.equal((await lostFoundRequest(new Request(url, { headers: signed }), "detail", { id: "bad" })).status, 400);

  const body = new FormData();
  body.append("location", "One");
  body.append("location", "Two");
  const multipart = new Request(url, { method: "POST", headers: { ...signed, origin: "http://localhost" }, body });
  assert.equal((await lostFoundRequest(multipart, "create")).status, 400);
});

test("storage adapter enforces private buckets and asks the provider for exactly 900 seconds", async () => {
  const calls: { path: string; method: string | undefined; body: BodyInit | null | undefined }[] = [];
  const path = "item/photo.png";
  const api = createLostFoundStorage({ base: "https://storage.example.test", token: "synthetic-fixture", bucket: "fixtures" },
    async (url, options) => {
      const pathname = new URL(String(url)).pathname;
      calls.push({ path: pathname, method: options?.method, body: options?.body });
      if (pathname.includes("/bucket/")) return Response.json({ public: false });
      if (pathname.includes("/sign/")) return Response.json({ signedURL: `/object/sign/fixtures/${path}?token=synthetic` });
      return Response.json({});
    });
  await api.assertPrivate();
  await api.upload(path, { bytes: new Uint8Array(2), mime: "image/png", extension: "png" });
  assert.equal(await api.signedUrl(path), `https://storage.example.test/storage/v1/object/sign/fixtures/${path}?token=synthetic`);
  await api.remove([path]);
  assert.deepEqual(calls.map(({ path, method }) => [path, method]), [
    ["/storage/v1/bucket/fixtures", undefined],
    ["/storage/v1/object/fixtures/item/photo.png", "POST"],
    ["/storage/v1/object/sign/fixtures/item/photo.png", "POST"],
    ["/storage/v1/object/fixtures", "DELETE"],
  ]);
  assert.deepEqual(JSON.parse(String(calls[2].body)), { expiresIn: 900 });
  assert.deepEqual(JSON.parse(String(calls[3].body)), { prefixes: [path] });
  const publicApi = createLostFoundStorage({ base: "https://storage.example.test", token: "synthetic-fixture", bucket: "fixtures" },
    async () => Response.json({ public: true }));
  await assert.rejects(publicApi.assertPrivate());
});

test("storage failures clean the entire staged batch or retain it for retry", async () => {
  const ledger = new Map<string, string[]>();
  const objects = new Set<string>();
  const photo = { bytes: new Uint8Array(2), mime: "image/png", extension: "png" } as const;
  let failure: "upload" | "database" | "uncertain" = "upload";
  let removeFails = false;
  let uploads = 0;
  const adapter: LostFoundStorage = {
    assertPrivate: async () => {},
    upload: async (path) => {
      objects.add(path);
      uploads += 1;
      if (failure === "upload" && uploads === 2) throw new Error("upload failed");
      if (failure === "uncertain") throw new PhotoUploadUncertain("upload response lost");
    },
    remove: async (paths) => {
      if (removeFails) throw new Error("cleanup failed");
      for (const path of paths) objects.delete(path);
    },
    signedUrl: async () => "",
  };
  const service = createLostFoundService({
    ...repository,
    createUploadBatch: async (id, paths) => { ledger.set(id, paths); },
    createReport: async () => { throw new Error("database failed"); },
    cleanUploadBatch: async (id, remove) => {
      await remove(ledger.get(id) ?? []);
      ledger.delete(id);
    },
    listRetryableBatches: async () => Array.from(ledger.keys(), (id) => ({ id })),
  }, () => adapter);
  await assert.rejects(service.create(student, input, [photo, photo]), /upload failed/);
  assert.equal(objects.size, 0);
  assert.equal(ledger.size, 0);

  failure = "database";
  removeFails = true;
  await assert.rejects(service.create(student, input, [photo]), /database failed/);
  assert.equal(objects.size, 1);
  assert.equal(ledger.size, 1);

  removeFails = false;
  await service.retryCleanup();
  assert.equal(objects.size, 0);
  assert.equal(ledger.size, 0);

  failure = "uncertain";
  await assert.rejects(service.create(student, input, [photo]), /upload response lost/);
  assert.equal(objects.size, 1);
  assert.equal(ledger.size, 1);
  await service.retryCleanup();
  assert.equal(objects.size, 0);
  assert.equal(ledger.size, 0);
});
