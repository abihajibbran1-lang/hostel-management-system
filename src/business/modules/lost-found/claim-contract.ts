import { z } from "zod";
import { reportQuery } from "./lost-found-contract.ts";

export const claimInput = z.object({ description: z.string().trim().min(1).max(2000) }).strict();
export const claimReview = z.object({ decision: z.enum(["APPROVED", "REJECTED"]) }).strict();
export const claimListQuery = z.object({
  cursor: reportQuery.shape.cursor,
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
}).strict();

export type ClaimListQuery = z.output<typeof claimListQuery>;
export type ClaimDecision = z.output<typeof claimReview>["decision"];

export class ClaimError extends Error {
  readonly kind: "not-found" | "forbidden" | "conflict";

  constructor(kind: ClaimError["kind"], message: string) {
    super(message);
    this.kind = kind;
  }
}

export function isLostFoundWarden(userId: string, configuredId = process.env.LOST_FOUND_WARDEN_ID?.trim()) {
  return Boolean(configuredId && userId.toLowerCase() === configuredId.toLowerCase());
}
