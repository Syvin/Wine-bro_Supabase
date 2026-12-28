/**
 * True when an error looks like a database or network timeout.
 *
 * Supabase returns errors as objects with `message` and `code`, which are not
 * always `Error` instances, so check the shape rather than the class.
 * Postgres reports a cancelled statement (statement_timeout) as code 57014.
 */
export function isTimeoutLikeError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }

  const { message, code } = error as { message?: unknown; code?: unknown };

  if (code === "57014") {
    return true;
  }

  const text = typeof message === "string" ? message.toLowerCase() : "";
  return text.includes("timeout") || text.includes("timed out");
}
