import sharp from "sharp";
import { z } from "zod";
import { imageLimits } from "./lost-found-contract.ts";

const imageFormats = { "image/jpeg": "jpeg", "image/png": "png", "image/webp": "webp" } as const;
type Mime = keyof typeof imageFormats;
export type ValidatedPhoto = { bytes: Uint8Array<ArrayBuffer>; mime: Mime; extension: (typeof imageFormats)[Mime] };

export function inputError(path: string, message: string) {
  return new z.ZodError([{ code: "custom", path: [path], message }]);
}

function matchesSignature(format: ValidatedPhoto["extension"], bytes: Buffer) {
  if (format === "jpeg") return bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  if (format === "png") return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  return bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
}

export async function validatePhotos(files: FormDataEntryValue[]) {
  if (files.length > imageLimits.count) throw inputError("photos", "Attach up to three photos.");
  const result: ValidatedPhoto[] = [];
  for (const file of files) {
    if (typeof file === "string" || !file.size || file.size > imageLimits.bytes) {
      throw inputError("photos", "Each attachment must be a photo of up to 5 MB.");
    }
    if (!Object.hasOwn(imageFormats, file.type)) throw inputError("photos", "Use JPEG, PNG, or WebP photos.");
    const mime = file.type as Mime;
    const extension = imageFormats[mime];
    const input = Buffer.from(await file.arrayBuffer());
    if (!matchesSignature(extension, input)) throw inputError("photos", "Photo content must match its image format.");

    try {
      const image = sharp(input, { animated: extension === "webp", failOn: "warning", limitInputPixels: 40_000_000 });
      if ((await image.metadata()).format !== extension) throw new Error("Unexpected image format");
      // Decode and re-encode to validate pixel data and remove private metadata such as GPS.
      const output = await image.autoOrient().toFormat(extension).toBuffer();
      if (output.length > imageLimits.bytes) throw new Error("Encoded image exceeds upload limit");
      result.push({ mime, extension, bytes: new Uint8Array(output) });
    } catch {
      throw inputError("photos", "Use a readable JPEG, PNG, or WebP photo within the upload limits.");
    }
  }
  return result;
}
