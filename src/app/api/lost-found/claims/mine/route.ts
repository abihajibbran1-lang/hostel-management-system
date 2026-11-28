import { claimRequest } from "../../claim-handlers.ts";

export function GET(request: Request) {
  return claimRequest(request, "mine");
}
