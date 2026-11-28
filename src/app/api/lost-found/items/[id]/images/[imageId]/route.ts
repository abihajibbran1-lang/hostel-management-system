import { lostFoundRequest } from "../../../../lost-found-handlers.ts";

export async function GET(request: Request, context: { params: Promise<{ id: string; imageId: string }> }) {
  return lostFoundRequest(request, "image", await context.params);
}
