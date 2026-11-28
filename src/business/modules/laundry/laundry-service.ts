import { utcToKarachiDateTime } from "../schedules/personal-schedule-time.ts";
import { canBookDate, laundryDateRange, laundryGrid } from "./laundry-contract.ts";
import { LaundryRepository, inLaundryTransaction, listBookings, listMachines, uniqueBookingConflict, type LaundryBooking } from "../../../data/repositories/laundry/laundry-repository.ts";

export class LaundryError extends Error {
  readonly status: 400 | 404 | 409;
  constructor(status: LaundryError["status"], message: string) { super(message); this.status = status; }
}

function presentBooking(booking: LaundryBooking, now: Date) {
  return {
    id: booking.id, slotId: booking.slotId,
    machine: { id: booking.slot.machine.id, name: booking.slot.machine.name, location: booking.slot.machine.location },
    startAt: booking.slot.startAt, endAt: booking.slot.endAt,
    status: booking.status === "CONFIRMED" && booking.slot.endAt <= now ? "ENDED" : booking.status,
    canCancel: booking.status === "CONFIRMED" && booking.slot.startAt > now,
  };
}

export async function laundryMachines(now = new Date()) {
  return { machines: await listMachines(), ...laundryDateRange(now) };
}

export async function studentBookings(userId: string, now = new Date()) {
  return (await listBookings(userId)).map((booking) => presentBooking(booking, now));
}

export function machineAvailability(machineId: string, date: string, clock = () => new Date()) {
  return inLaundryTransaction(async (tx) => {
    const repo = new LaundryRepository(tx);
    if (!(await repo.lockActiveMachine(machineId))) throw new LaundryError(404, "Active machine not found.");
    if (!canBookDate(date, clock())) throw new LaundryError(400, "Choose a date within the next seven calendar days, including today.");
    const slots = await repo.ensureDay(machineId, laundryGrid(date));
    const now = clock();
    return slots.map(({ id, startAt, endAt, status }) => ({
      id, startAt, endAt, status: startAt <= now && status === "AVAILABLE" ? "UNAVAILABLE" : status,
    }));
  });
}

export async function reserveLaundry(userId: string, slotId: string, clock = () => new Date()) {
  try {
    return await inLaundryTransaction(async (tx) => {
      const repo = new LaundryRepository(tx);
      const slot = await repo.lockSlot(slotId);
      if (!slot || !(await repo.lockActiveMachine(slot.machineId))) throw new LaundryError(404, "Active slot not found.");
      const now = clock();
      const date = utcToKarachiDateTime(slot.startAt).slice(0, 10);
      if (slot.startAt <= now || !canBookDate(date, now)) throw new LaundryError(400, "This slot is outside the booking window.");
      if (slot.status !== "AVAILABLE") throw new LaundryError(409, "This slot is no longer available.");
      const booking = await repo.book(slot.id, userId, now);
      if (!booking) throw new LaundryError(409, "This slot is no longer available.");
      return presentBooking(booking, now);
    });
  } catch (error) {
    if (uniqueBookingConflict(error)) throw new LaundryError(409, "This slot is no longer available.");
    throw error;
  }
}

export function cancelLaundry(userId: string, id: string, clock = () => new Date()) {
  return inLaundryTransaction(async (tx) => {
    const repo = new LaundryRepository(tx);
    const initial = await repo.ownedBooking(id, userId);
    if (!initial) throw new LaundryError(404, "Reservation not found.");
    const slot = await repo.lockSlot(initial.slotId);
    const latest = await repo.ownedBooking(id, userId);
    if (!slot || !latest) throw new LaundryError(404, "Reservation not found.");
    if (latest.status === "CANCELLED") return presentBooking(latest, clock());
    const active = await repo.lockActiveMachine(slot.machineId);
    const now = clock();
    if (latest.status !== "CONFIRMED" || slot.startAt <= now) throw new LaundryError(400, "Only a future confirmed reservation can be cancelled.");
    const release = active && slot.status === "BOOKED" && canBookDate(utcToKarachiDateTime(slot.startAt).slice(0, 10), now);
    return presentBooking(await repo.cancel(latest, now, release), now);
  });
}
