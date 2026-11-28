import type { Prisma } from "@prisma/client";
import type { ReportInput, ReportQuery } from "../../../business/modules/lost-found/lost-found-contract.ts";
import { prisma } from "../../database/prisma.ts";

const studentVisible = { status: { in: ["OPEN", "CLAIMED", "RETURNED"] } } satisfies Prisma.LostFoundItemWhereInput;
const itemFields = {
  id: true, itemType: true, title: true, description: true, location: true,
  eventDate: true, status: true, createdAt: true,
} as const;
const detailFields = {
  ...itemFields,
  images: { select: { id: true }, orderBy: { id: "asc" } },
} as const;
const order = [{ createdAt: "desc" }, { id: "desc" }] satisfies Prisma.LostFoundItemOrderByWithRelationInput[];
export const reportPageSize = 20;

function literalSearch(value: string) {
  return { contains: value.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" } as const;
}

export function searchReports(query: ReportQuery) {
  const { search, itemType, eventDate, location, cursor } = query;
  const olderThan = cursor ? new Date(cursor.time) : undefined;
  return prisma.lostFoundItem.findMany({
    where: {
      ...studentVisible,
      itemType,
      ...(eventDate && { eventDate: new Date(eventDate) }),
      ...(location && { location: literalSearch(location) }),
      AND: [
        ...(search ? [{ OR: [{ title: literalSearch(search) }, { description: literalSearch(search) }] }] : []),
        ...(cursor && olderThan ? [{ OR: [{ createdAt: { lt: olderThan } }, { createdAt: olderThan, id: { lt: cursor.id } }] }] : []),
      ],
    },
    orderBy: order, take: reportPageSize + 1, select: itemFields,
  });
}

export function getReport(id: string) {
  return prisma.lostFoundItem.findFirst({ where: { ...studentVisible, id }, select: detailFields });
}

export async function getStudentReport(id: string, studentId: string) {
  const row = await prisma.lostFoundItem.findFirst({
    where: { ...studentVisible, id },
    select: {
      ...detailFields, reportedBy: true,
      claims: { where: { claimantUserId: studentId }, select: { id: true }, take: 1 },
    },
  });
  if (!row) return null;
  const { reportedBy, claims, ...report } = row;
  return {
    ...report,
    canClaim: report.status === "OPEN" && report.itemType === "FOUND" && reportedBy !== studentId && !claims.length,
  };
}

export function getReportImage(itemId: string, id: string) {
  return prisma.lostFoundImage.findFirst({
    where: { id, itemId, item: studentVisible }, select: { storagePath: true },
  });
}

export async function createUploadBatch(id: string, paths: string[]) {
  await prisma.lostFoundUploadBatch.create({ data: { id, paths, retryAt: new Date(Date.now() + 10 * 60_000) } });
}

export function createReport(id: string, reportedBy: string, input: ReportInput, images: { id: string; storagePath: string }[]) {
  return prisma.$transaction(async (transaction) => {
    // A competing cleanup must finish or roll back before this transaction can commit the report.
    if (images.length) await transaction.lostFoundUploadBatch.delete({ where: { id } });
    return transaction.lostFoundItem.create({
      data: {
        ...input, id, reportedBy, eventDate: new Date(input.eventDate),
        images: { create: images.map((image) => ({ ...image, uploadedBy: reportedBy })) },
      },
      select: detailFields,
    });
  });
}

export async function listRetryableBatches(now: Date) {
  return prisma.lostFoundUploadBatch.findMany({
    where: { retryAt: { lte: now } }, orderBy: { retryAt: "asc" }, take: 100, select: { id: true },
  });
}

export function cleanUploadBatch(id: string, remove: (paths: string[]) => Promise<void>) {
  return prisma.$transaction(async (transaction) => {
    const [batch] = await transaction.$queryRaw<{ paths: string[] }[]>`
      SELECT paths FROM lost_found_upload_batches WHERE id = ${id}::uuid FOR UPDATE
    `;
    if (!batch) return;
    await remove(batch.paths);
    await transaction.lostFoundUploadBatch.delete({ where: { id } });
  }, { timeout: 15_000 });
}
