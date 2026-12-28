import { NextResponse } from "next/server";
import { syncInventoryFromGoogleSheet } from "@/lib/actions/googleSync";
import { isTimeoutLikeError } from "@/lib/http/errors";
import { checkSyncToken } from "@/lib/http/syncAuth";

/** Shared POST handler for the sheet-to-database inventory sync endpoints. */
export async function handleInventorySync(request: Request) {
  const auth = checkSyncToken(request);

  if (auth === "not_configured") {
    console.error("Inventory sync refused: GOOGLE_SYNC_TOKEN is not set");
    return NextResponse.json(
      { error: "Sync is not configured", code: "SYNC_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  if (auth === "unauthorized") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const synced = await syncInventoryFromGoogleSheet();
    return NextResponse.json({ success: true, synced }, { status: 200 });
  } catch (error) {
    if (isTimeoutLikeError(error)) {
      return NextResponse.json(
        { error: "Database timeout. Please retry.", code: "DB_TIMEOUT" },
        { status: 504 }
      );
    }

    console.error("Inventory sync failed", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Server error" },
      { status: 500 }
    );
  }
}
