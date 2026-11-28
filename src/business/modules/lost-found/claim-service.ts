import type { AuthenticatedIdentity } from "../auth/jwt-service.ts";
import { claimPageSize, listClaims, withClaimTransaction } from "../../../data/repositories/lost-found/claim-repository.ts";
import { ClaimError, isLostFoundWarden, type ClaimDecision, type ClaimListQuery } from "./claim-contract.ts";
import { encodeReportCursor } from "./lost-found-contract.ts";

function requireStudent(actor: AuthenticatedIdentity) {
  if (actor.role !== "STUDENT") throw new ClaimError("forbidden", "Student access is required.");
}

export function requireLostFoundWarden(actor: AuthenticatedIdentity) {
  if (actor.role !== "WARDEN" || !isLostFoundWarden(actor.userId)) {
    throw new ClaimError("forbidden", "Lost & Found Warden access is required.");
  }
}

export async function claimList(actor: AuthenticatedIdentity, scope: "mine" | "warden", query: ClaimListQuery) {
  if (scope === "warden") requireLostFoundWarden(actor);
  else requireStudent(actor);
  const rows = await listClaims(scope === "warden" ? "warden" : { claimantUserId: actor.userId }, query);
  const claims = rows.slice(0, claimPageSize);
  const last = claims.at(-1);
  return { claims, nextCursor: rows.length > claimPageSize && last ? encodeReportCursor(last.id, last.createdAt) : null };
}

export async function submitClaim(actor: AuthenticatedIdentity, itemId: string, description: string) {
  requireStudent(actor);
  return withClaimTransaction(async (repo) => {
    const item = await repo.lockItem(itemId);
    if (!item || item.status === "CLOSED") throw new ClaimError("not-found", "Report not found.");
    if (item.reportedBy === actor.userId) throw new ClaimError("forbidden", "You cannot claim your own report.");
    const existing = await repo.existingClaim(itemId, actor.userId);
    if (existing) {
      if (existing.description !== description) throw new ClaimError("conflict", "You already submitted a claim for this item.");
      return { claim: existing, created: false };
    }
    if (item.itemType !== "FOUND" || item.status !== "OPEN") {
      throw new ClaimError("conflict", "Only open Found reports accept new claims.");
    }
    return { claim: await repo.createClaim(itemId, actor.userId, description), created: true };
  });
}

export async function updateClaim(actor: AuthenticatedIdentity, id: string, action: ClaimDecision | "HANDOVER") {
  requireLostFoundWarden(actor);
  return withClaimTransaction(async (repo) => {
    const reference = await repo.findClaimItem(id);
    if (!reference) throw new ClaimError("not-found", "Claim not found.");
    const item = await repo.lockItem(reference.itemId);
    const claim = await repo.wardenClaim(id);
    if (!item || !claim) throw new ClaimError("not-found", "Claim not found.");

    if (action === "HANDOVER") {
      if (claim.status === "APPROVED" && item.status === "RETURNED" && claim.handoverAt) return claim;
      if (claim.status !== "APPROVED" || item.status !== "CLAIMED" || claim.handoverAt) {
        throw new ClaimError("conflict", "An approved claim awaiting handover is required.");
      }
      return repo.recordHandover(id, item.id, actor.userId, new Date());
    }

    if (claim.status === action) return claim;
    if (claim.status !== "PENDING" || item.status !== "OPEN" || item.itemType !== "FOUND") {
      throw new ClaimError("conflict", "This claim can no longer be reviewed.");
    }
    return repo.review(id, item.id, action, actor.userId, new Date());
  });
}
