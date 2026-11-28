import { Prisma } from "@prisma/client";
import { prisma } from "../../database/prisma.ts";

const include = { slot: { include: { machine: true } } } as const;
export type LaundryBooking = Prisma.LaundryReservationGetPayload<{ include: typeof include }>;
export const inLaundryTransaction = <T>(run: (tx: Prisma.TransactionClient) => Promise<T>) => prisma.$transaction(run);

export function listMachines() {
  return prisma.laundryMachine.findMany({ where: { isActive: true }, select: { id: true, name: true, location: true }, orderBy: [{ name: "asc" }, { id: "asc" }] });
}

export function listBookings(userId: string) {
  return prisma.laundryReservation.findMany({ where: { userId }, include, orderBy: [{ bookedAt: "desc" }, { id: "desc" }] });
}

export class LaundryRepository {
  private readonly tx: Prisma.TransactionClient;
  constructor(tx: Prisma.TransactionClient) { this.tx = tx; }

  async lockActiveMachine(machineId: string) {
    const rows = await this.tx.$queryRaw<{ id: string }[]>`SELECT id FROM laundry_machines WHERE id = ${machineId}::uuid AND is_active FOR SHARE`;
    return rows.length > 0;
  }

  async ensureDay(machineId: string, grid: { startAt: Date; endAt: Date }[]) {
    await this.tx.laundrySlot.createMany({ data: grid.map((slot) => ({ machineId, ...slot })), skipDuplicates: true });
    return this.tx.laundrySlot.findMany({
      where: { machineId, startAt: { in: grid.map(({ startAt }) => startAt) } }, orderBy: { startAt: "asc" },
    });
  }

  async lockSlot(id: string) {
    await this.tx.$queryRaw`SELECT id FROM laundry_slots WHERE id = ${id}::uuid FOR UPDATE`;
    return this.tx.laundrySlot.findUnique({ where: { id } });
  }

  ownedBooking(id: string, userId: string) {
    return this.tx.laundryReservation.findFirst({ where: { id, userId }, include });
  }

  async book(slotId: string, userId: string, now: Date) {
    const existing = await this.tx.laundryReservation.findFirst({ where: { slotId, status: "CONFIRMED" }, select: { id: true } });
    if (existing) return null;
    await this.tx.laundrySlot.update({ where: { id: slotId }, data: { status: "BOOKED" } });
    return this.tx.laundryReservation.create({ data: { slotId, userId, bookedAt: now }, include });
  }

  async cancel(booking: LaundryBooking, now: Date, release: boolean) {
    await this.tx.laundrySlot.update({
      where: { id: booking.slotId }, data: { status: release ? "AVAILABLE" : "UNAVAILABLE" },
    });
    return this.tx.laundryReservation.update({
      where: { id: booking.id }, data: { status: "CANCELLED", cancelledAt: now }, include,
    });
  }
}

export function uniqueBookingConflict(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}
