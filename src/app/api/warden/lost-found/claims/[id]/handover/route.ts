import { claimRequest } from "../../../../../lost-found/claim-handlers.ts";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return claimRequest(request, "handover", (await context.params).id);
}
