import { NextResponse } from "next/server";
import { syncInventoryFromGoogleSheet } from "@/lib/actions/googleSync";

function isTimeoutLikeError(error: unknown): boolean {
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  return message.includes("timeout") || message.includes("timed out");
}

function isAuthorized(request: Request): boolean {
  const expected = process.env.GOOGLE_SYNC_TOKEN;
  if (!expected) {
    return true;
  }

  const provided = request.headers.get("x-sync-token");
  return provided === expected;
}

export async function POST(request: Request) {
  try {
    if (!isAuthorized(request)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const synced = await syncInventoryFromGoogleSheet();

    return NextResponse.json({ success: true, synced }, { status: 200 });
  } catch (error) {
    if (isTimeoutLikeError(error)) {
      return NextResponse.json(
        { error: "Database timeout. Please retry.", code: "DB_TIMEOUT" },
        { status: 504 }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Server error" },
      { status: 500 }
    );
  }
}
