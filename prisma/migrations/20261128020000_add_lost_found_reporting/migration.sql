-- CreateEnum
CREATE TYPE "LostFoundItemType" AS ENUM ('Lost', 'Found');

-- CreateEnum
CREATE TYPE "LostFoundItemStatus" AS ENUM ('Open', 'Claimed', 'Returned', 'Closed');

-- CreateTable
CREATE TABLE "lost_found_items" (
    "id" UUID NOT NULL,
    "reported_by" UUID NOT NULL,
    "item_type" "LostFoundItemType" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "event_date" DATE NOT NULL,
    "status" "LostFoundItemStatus" NOT NULL DEFAULT 'Open',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lost_found_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lost_found_images" (
    "id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "storage_path" TEXT NOT NULL,
    "uploaded_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lost_found_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lost_found_upload_batches" (
    "id" UUID NOT NULL,
    "paths" TEXT[] NOT NULL,
    "retry_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lost_found_upload_batches_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "lost_found_upload_batches_paths_check" CHECK (cardinality("paths") BETWEEN 1 AND 3)
);

-- CreateIndex
CREATE INDEX "lost_found_items_created_at_id_idx" ON "lost_found_items"("created_at", "id");

-- CreateIndex
CREATE UNIQUE INDEX "lost_found_images_storage_path_key" ON "lost_found_images"("storage_path");

-- CreateIndex
CREATE INDEX "lost_found_images_item_id_idx" ON "lost_found_images"("item_id");

-- CreateIndex
CREATE INDEX "lost_found_upload_batches_retry_at_idx" ON "lost_found_upload_batches"("retry_at");

-- AddForeignKey
ALTER TABLE "lost_found_items" ADD CONSTRAINT "lost_found_items_reported_by_fkey" FOREIGN KEY ("reported_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lost_found_images" ADD CONSTRAINT "lost_found_images_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "lost_found_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lost_found_images" ADD CONSTRAINT "lost_found_images_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
