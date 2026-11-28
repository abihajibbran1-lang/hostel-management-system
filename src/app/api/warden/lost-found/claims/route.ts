import { claimRequest } from "../../../lost-found/claim-handlers.ts";

export function GET(request: Request) {
  return claimRequest(request, "warden");
}
