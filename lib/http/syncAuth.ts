import { createHash, timingSafeEqual } from "node:crypto";

export type SyncAuthResult = "ok" | "unauthorized" | "not_configured";

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/**
 * Checks the `x-sync-token` header against GOOGLE_SYNC_TOKEN.
 *
 * Fails closed: if the token is not configured, nobody can trigger a sync.
 * Both values are hashed first so the comparison takes the same time
 * whatever their lengths.
 */
export function checkSyncToken(request: Request): SyncAuthResult {
  const expected = process.env.GOOGLE_SYNC_TOKEN;
  if (!expected) {
    return "not_configured";
  }

  const provided = request.headers.get("x-sync-token") ?? "";
  return timingSafeEqual(digest(provided), digest(expected)) ? "ok" : "unauthorized";
}
