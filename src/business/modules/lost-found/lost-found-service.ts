import { randomUUID } from "node:crypto";
import * as reports from "../../../data/repositories/lost-found/lost-found-repository.ts";
import { createLostFoundStorage } from "../../../data/storage/lost-found-storage.ts";
import { encodeReportCursor, PhotoUploadUncertain, type ReportInput, type ReportQuery } from "./lost-found-contract.ts";
import type { ValidatedPhoto } from "./lost-found-images.ts";

export function createLostFoundService(repository = reports, storage = createLostFoundStorage) {
  return {
    async create(reportedBy: string, input: ReportInput, photos: ValidatedPhoto[]) {
      const id = randomUUID();
      if (!photos.length) return repository.createReport(id, reportedBy, input, []);
      const adapter = storage();
      await adapter.assertPrivate();
      const images = photos.map(({ extension }) => {
        const imageId = randomUUID();
        return { id: imageId, storagePath: `${id}/${imageId}.${extension}` };
      });
      await repository.createUploadBatch(id, images.map(({ storagePath }) => storagePath));
      try {
        for (const [index, image] of images.entries()) await adapter.upload(image.storagePath, photos[index]);
        return await repository.createReport(id, reportedBy, input, images);
      } catch (error) {
        // A lost provider response can precede a late upload. Keep its paths for delayed cleanup.
        if (error instanceof PhotoUploadUncertain) throw error;
        try {
          await repository.cleanUploadBatch(id, (paths) => adapter.remove(paths));
        } catch {
          // Failed cleanup leaves the batch available for an operator retry.
        }
        throw error;
      }
    },
    async search(query: ReportQuery) {
      const rows = await repository.searchReports(query);
      const items = rows.slice(0, reports.reportPageSize);
      const last = items.at(-1);
      return {
        items,
        nextCursor: rows.length > items.length && last ? encodeReportCursor(last.id, last.createdAt) : null,
      };
    },
    get: repository.getReport,
    getForStudent: repository.getStudentReport,
    async photoUrl(itemId: string, imageId: string) {
      const image = await repository.getReportImage(itemId, imageId);
      if (!image) return null;
      const adapter = storage();
      await adapter.assertPrivate();
      return adapter.signedUrl(image.storagePath);
    },
    async retryCleanup(now = new Date()) {
      const adapter = storage();
      let failed = 0;
      for (const { id } of await repository.listRetryableBatches(now)) {
        try {
          await repository.cleanUploadBatch(id, (paths) => adapter.remove(paths));
        } catch {
          failed += 1;
        }
      }
      return { failed };
    },
  };
}
