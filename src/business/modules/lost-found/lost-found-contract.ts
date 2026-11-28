import { z } from "zod";
import { karachiLocalDateSchema, utcToKarachiDateTime } from "../schedules/personal-schedule-time.ts";

export class PhotoStorageUnavailable extends Error {}
export class PhotoUploadUncertain extends PhotoStorageUnavailable {}

export const itemTypes = ["LOST", "FOUND"] as const;
export const reportedItemId = z.string().uuid();
export const imageLimits = { count: 3, bytes: 5 * 1024 * 1024, signedUrlSeconds: 15 * 60 } as const;

export function reportInput(now = new Date()) {
  const today = utcToKarachiDateTime(now).slice(0, 10);
  return z.object({
    itemType: z.enum(itemTypes),
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().min(1).max(2000),
    location: z.string().trim().min(1).max(120),
    eventDate: karachiLocalDateSchema.refine((date) => date <= today, "Event date cannot be in the future."),
  }).strict();
}

const cursorFields = z.object({ id: reportedItemId, time: z.string().datetime({ precision: 3 }) });
export type ReportCursor = z.infer<typeof cursorFields>;
export function encodeReportCursor(id: string, createdAt: Date) {
  return Buffer.from(JSON.stringify({ id, time: createdAt.toISOString() })).toString("base64url");
}

const cursorInput = z.string().max(240).regex(/^[A-Za-z0-9_-]+$/).transform((value, context) => {
  try {
    return cursorFields.parse(JSON.parse(Buffer.from(value, "base64url").toString("utf8")));
  } catch {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Invalid cursor." });
    return z.NEVER;
  }
});

export const reportQuery = z.object({
  search: z.string().trim().max(120).optional(),
  itemType: z.enum(itemTypes).optional(),
  eventDate: karachiLocalDateSchema.optional(),
  location: z.string().trim().max(120).optional(),
  cursor: cursorInput.optional(),
}).strict();

export type ReportInput = z.output<ReturnType<typeof reportInput>>;
export type ReportQuery = z.output<typeof reportQuery>;
