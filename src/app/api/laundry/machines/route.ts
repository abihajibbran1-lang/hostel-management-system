import { laundryRequest } from "../laundry-handlers.ts";

export function GET(request: Request) {
  return laundryRequest(request, "machines");
}
