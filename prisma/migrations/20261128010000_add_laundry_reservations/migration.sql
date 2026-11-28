-- CreateEnum
CREATE TYPE "LaundrySlotStatus" AS ENUM ('Available', 'Unavailable', 'Booked');

-- CreateEnum
CREATE TYPE "LaundryReservationStatus" AS ENUM ('Confirmed', 'Cancelled', 'Completed');

-- CreateTable
CREATE TABLE "laundry_machines" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "laundry_machines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "laundry_slots" (
    "id" UUID NOT NULL,
    "machine_id" UUID NOT NULL,
    "start_at" TIMESTAMPTZ(3) NOT NULL,
    "end_at" TIMESTAMPTZ(3) NOT NULL,
    "status" "LaundrySlotStatus" NOT NULL DEFAULT 'Available',

    CONSTRAINT "laundry_slots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "laundry_reservations" (
    "id" UUID NOT NULL,
    "slot_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "status" "LaundryReservationStatus" NOT NULL DEFAULT 'Confirmed',
    "booked_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelled_at" TIMESTAMPTZ(3),

    CONSTRAINT "laundry_reservations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "laundry_slots_machine_id_start_at_key" ON "laundry_slots"("machine_id", "start_at");

-- Hour-aligned starts plus exact one-hour duration make overlaps on one
-- machine impossible once (machine_id, start_at) is unique.
ALTER TABLE "laundry_slots"
  ADD CONSTRAINT "laundry_slots_hour_grid" CHECK (
    "end_at" = "start_at" + INTERVAL '60 minutes'
    AND mod(EXTRACT(EPOCH FROM "start_at"), 3600) = 0
    AND EXTRACT(HOUR FROM "start_at" AT TIME ZONE 'Asia/Karachi') BETWEEN 8 AND 19
    AND EXTRACT(MINUTE FROM "start_at" AT TIME ZONE 'Asia/Karachi') = 0
  );

CREATE UNIQUE INDEX "laundry_reservations_one_confirmed_per_slot"
  ON "laundry_reservations" ("slot_id") WHERE "status" = 'Confirmed';

-- CreateIndex
CREATE INDEX "laundry_reservations_user_id_booked_at_idx" ON "laundry_reservations"("user_id", "booked_at");

-- AddForeignKey
ALTER TABLE "laundry_slots" ADD CONSTRAINT "laundry_slots_machine_id_fkey" FOREIGN KEY ("machine_id") REFERENCES "laundry_machines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laundry_reservations" ADD CONSTRAINT "laundry_reservations_slot_id_fkey" FOREIGN KEY ("slot_id") REFERENCES "laundry_slots"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laundry_reservations" ADD CONSTRAINT "laundry_reservations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
