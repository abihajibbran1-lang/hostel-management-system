import { imageLimits, PhotoStorageUnavailable, PhotoUploadUncertain } from "../../business/modules/lost-found/lost-found-contract.ts";
import type { ValidatedPhoto } from "../../business/modules/lost-found/lost-found-images.ts";

export interface LostFoundStorage {
  assertPrivate(): Promise<void>;
  upload(path: string, photo: ValidatedPhoto): Promise<void>;
  remove(paths: string[]): Promise<void>;
  signedUrl(path: string): Promise<string>;
}

export function createLostFoundStorage(
  config = {
    base: process.env.SUPABASE_URL,
    token: process.env.SUPABASE_STORAGE_SERVICE_ROLE_KEY,
    bucket: process.env.SUPABASE_LOST_FOUND_BUCKET,
  },
  request: typeof fetch = fetch,
): LostFoundStorage {
  const { base, token, bucket } = config;
  if (!base || !token || !bucket) throw new PhotoStorageUnavailable();
  const credentials = token;
  let origin: URL;
  try { origin = new URL(base); } catch { throw new PhotoStorageUnavailable(); }
  if (origin.protocol !== "https:" && !(origin.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname))) {
    throw new PhotoStorageUnavailable();
  }

  const storageBase = new URL("/storage/v1/", origin);
  const bucketKey = encodeURIComponent(bucket);
  const objectKey = (path: string) => [bucketKey, ...path.split("/").map(encodeURIComponent)].join("/");
  const json = { "content-type": "application/json" };

  async function call(path: string, options?: RequestInit, isUpload = false) {
    const response = await request(new URL(path, storageBase), {
      ...options,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
      headers: { apikey: credentials, authorization: `Bearer ${credentials}`, ...options?.headers },
    }).catch(() => {
      throw isUpload ? new PhotoUploadUncertain() : new PhotoStorageUnavailable();
    });
    if (!response.ok) throw new PhotoStorageUnavailable();
    return response;
  }

  return {
    async assertPrivate() {
      const result = await call(`bucket/${bucketKey}`);
      const metadata: { public?: boolean } = await result.json();
      if (metadata.public !== false) throw new PhotoStorageUnavailable();
    },
    async upload(path, photo) {
      await call(`object/${objectKey(path)}`, {
        method: "POST",
        headers: { "content-type": photo.mime, "cache-control": "private, no-store", "x-upsert": "false" },
        body: photo.bytes,
      }, true);
    },
    async remove(paths) {
      await call(`object/${bucketKey}`, { method: "DELETE", headers: json, body: JSON.stringify({ prefixes: paths }) });
    },
    async signedUrl(path) {
      const key = objectKey(path);
      const response = await call(`object/sign/${key}`, {
        method: "POST", headers: json, body: JSON.stringify({ expiresIn: imageLimits.signedUrlSeconds }),
      });
      const result: { signedURL?: string } = await response.json();
      if (typeof result.signedURL !== "string" || !result.signedURL.startsWith(`/object/sign/${key}?`)) {
        throw new PhotoStorageUnavailable();
      }
      const signed = new URL(result.signedURL.slice(1), storageBase);
      if (!signed.searchParams.get("token")) throw new PhotoStorageUnavailable();
      return signed.href;
    },
  };
}
