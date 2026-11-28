import { claimRequest } from "../../../claim-handlers.ts";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return claimRequest(request, "submit", (await context.params).id);
}
