import { laundryRequest } from "../../../laundry-handlers.ts";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return laundryRequest(request, "cancel", (await context.params).id);
}
