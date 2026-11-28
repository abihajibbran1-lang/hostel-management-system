import type { Prisma } from "@prisma/client";
import type { ClaimDecision, ClaimListQuery } from "../../../business/modules/lost-found/claim-contract.ts";
import { prisma } from "../../database/prisma.ts";

const studentClaimFields = {
  id: true, description: true, status: true, createdAt: true, reviewedAt: true, handoverAt: true,
  item: { select: { id: true, title: true, status: true } },
} as const;

const wardenClaimFields = {
  ...studentClaimFields, reviewedBy: true, handoverBy: true,
  claimant: { select: { id: true, fullName: true } },
  item: { select: { id: true, title: true, status: true, location: true, description: true, eventDate: true } },
} as const;

type ClaimScope = { claimantUserId: string } | "warden";
export const claimPageSize = 20;

export function listClaims(scope: ClaimScope, query: ClaimListQuery) {
  const { status, cursor } = query;
  const time = cursor ? new Date(cursor.time) : undefined;
  const where: Prisma.LostFoundClaimWhereInput = {
    ...(scope === "warden" ? {} : scope),
    status,
    ...(cursor && time ? { OR: [{ createdAt: { lt: time } }, { createdAt: time, id: { lt: cursor.id } }] } : {}),
  };
  const options = { where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: claimPageSize + 1 } satisfies Prisma.LostFoundClaimFindManyArgs;
  return scope === "warden"
    ? prisma.lostFoundClaim.findMany({ ...options, select: wardenClaimFields })
    : prisma.lostFoundClaim.findMany({ ...options, select: studentClaimFields });
}

export function withClaimTransaction<T>(run: (repo: ClaimTransaction) => Promise<T>) {
  return prisma.$transaction((transaction) => run(new ClaimTransaction(transaction)));
}

class ClaimTransaction {
  private readonly tx: Prisma.TransactionClient;

  constructor(tx: Prisma.TransactionClient) {
    this.tx = tx;
  }

  async lockItem(id: string) {
    await this.tx.$queryRaw`SELECT id FROM lost_found_items WHERE id = ${id}::uuid FOR UPDATE`;
    return this.tx.lostFoundItem.findUnique({
      where: { id }, select: { id: true, status: true, itemType: true, reportedBy: true },
    });
  }

  findClaimItem(id: string) {
    return this.tx.lostFoundClaim.findUnique({ where: { id }, select: { itemId: true } });
  }

  existingClaim(itemId: string, claimantUserId: string) {
    return this.tx.lostFoundClaim.findUnique({
      where: { itemId_claimantUserId: { itemId, claimantUserId } }, select: studentClaimFields,
    });
  }

  createClaim(itemId: string, claimantUserId: string, description: string) {
    return this.tx.lostFoundClaim.create({ data: { itemId, claimantUserId, description }, select: studentClaimFields });
  }

  wardenClaim(id: string) {
    return this.tx.lostFoundClaim.findUnique({ where: { id }, select: wardenClaimFields });
  }

  async review(id: string, itemId: string, status: ClaimDecision, reviewedBy: string, reviewedAt: Date) {
    await this.tx.lostFoundClaim.update({ where: { id }, data: { status, reviewedBy, reviewedAt } });
    if (status === "APPROVED") {
      await this.tx.lostFoundClaim.updateMany({
        where: { itemId, status: "PENDING" }, data: { status: "REJECTED", reviewedBy, reviewedAt },
      });
      await this.tx.lostFoundItem.update({ where: { id: itemId }, data: { status: "CLAIMED" } });
    }
    return this.tx.lostFoundClaim.findUniqueOrThrow({ where: { id }, select: wardenClaimFields });
  }

  async recordHandover(id: string, itemId: string, handoverBy: string, handoverAt: Date) {
    await this.tx.lostFoundClaim.update({ where: { id }, data: { handoverBy, handoverAt } });
    await this.tx.lostFoundItem.update({ where: { id: itemId }, data: { status: "RETURNED" } });
    return this.tx.lostFoundClaim.findUniqueOrThrow({ where: { id }, select: wardenClaimFields });
  }
}
