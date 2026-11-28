import { z } from "zod";
import { karachiDateTimeToUtc, karachiLocalDateSchema, utcToKarachiDateTime } from "../schedules/personal-schedule-time.ts";

export const laundryId = z.string().uuid();
export const laundrySlotQuery = z.object({ machineId: laundryId, date: karachiLocalDateSchema }).strict();
export const laundryBookingInput = z.object({ slotId: laundryId }).strict();
export const HOUR_MS = 3_600_000;

export function laundryDateRange(now: Date) {
  const today = utcToKarachiDateTime(now).slice(0, 10);
  const last = new Date(`${today}T00:00:00Z`);
  last.setUTCDate(last.getUTCDate() + 6);
  return { today, through: last.toISOString().slice(0, 10) };
}

export function canBookDate(date: string, now: Date) {
  const { today, through } = laundryDateRange(now);
  return date >= today && date <= through;
}

export function laundryGrid(date: string) {
  return Array.from({ length: 12 }, (_, i) => {
    const startAt = karachiDateTimeToUtc(`${date}T${String(i + 8).padStart(2, "0")}:00`);
    if (!startAt) throw new Error("Invalid laundry slot start.");
    return { startAt, endAt: new Date(startAt.getTime() + HOUR_MS) };
  });
}
