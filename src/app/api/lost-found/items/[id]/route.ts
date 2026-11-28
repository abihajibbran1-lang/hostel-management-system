import { lostFoundRequest } from "../../lost-found-handlers.ts";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return lostFoundRequest(request, "detail", await context.params);
}
