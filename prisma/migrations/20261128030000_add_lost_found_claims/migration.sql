-- CreateEnum
CREATE TYPE "LostFoundClaimStatus" AS ENUM ('Pending', 'Approved', 'Rejected');

-- CreateTable
CREATE TABLE "lost_found_claims" (
    "id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "claimant_user_id" UUID NOT NULL,
    "claim_description" TEXT NOT NULL,
    "status" "LostFoundClaimStatus" NOT NULL DEFAULT 'Pending',
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMPTZ(3),
    "handover_by" UUID,
    "handover_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lost_found_claims_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lost_found_claims_claimant_user_id_created_at_id_idx" ON "lost_found_claims"("claimant_user_id", "created_at", "id");

-- CreateIndex
CREATE INDEX "lost_found_claims_created_at_id_idx" ON "lost_found_claims"("created_at", "id");

-- CreateIndex
CREATE UNIQUE INDEX "lost_found_claims_item_id_claimant_user_id_key" ON "lost_found_claims"("item_id", "claimant_user_id");

-- AddForeignKey
ALTER TABLE "lost_found_claims" ADD CONSTRAINT "lost_found_claims_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "lost_found_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lost_found_claims" ADD CONSTRAINT "lost_found_claims_claimant_user_id_fkey" FOREIGN KEY ("claimant_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lost_found_claims" ADD CONSTRAINT "lost_found_claims_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lost_found_claims" ADD CONSTRAINT "lost_found_claims_handover_by_fkey" FOREIGN KEY ("handover_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "lost_found_claims_one_approved_per_item"
  ON "lost_found_claims" ("item_id") WHERE "status" = 'Approved';

ALTER TABLE "lost_found_claims" ADD CONSTRAINT "lost_found_claims_review_fields_check"
  CHECK (("status" = 'Pending' AND "reviewed_by" IS NULL AND "reviewed_at" IS NULL)
      OR ("status" <> 'Pending' AND "reviewed_by" IS NOT NULL AND "reviewed_at" IS NOT NULL));

ALTER TABLE "lost_found_claims" ADD CONSTRAINT "lost_found_claims_handover_fields_check"
  CHECK (("handover_by" IS NULL AND "handover_at" IS NULL)
      OR ("status" = 'Approved' AND "handover_by" IS NOT NULL AND "handover_at" IS NOT NULL));
