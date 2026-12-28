import { handleInventorySync } from "@/lib/http/syncHandler";

export async function POST(request: Request) {
  return handleInventorySync(request);
}
