import { laundryRequest } from "../laundry-handlers.ts";

export function POST(request: Request) {
  return laundryRequest(request, "reserve");
}
