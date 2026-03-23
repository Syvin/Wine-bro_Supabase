import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { createServiceSupabaseClient } from "@/lib/supabase";
import { fetchInventoryFromGoogleSheet } from "@/lib/google/sheets";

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

    await request.text();

    const supabase = createServiceSupabaseClient();
    const inventoryRows = await fetchInventoryFromGoogleSheet();

    if (inventoryRows.length === 0) {
      return NextResponse.json({ success: true, synced: 0 }, { status: 200 });
    }

    const { error } = await supabase.from("inventory").upsert(inventoryRows, {
      onConflict: "sku",
      ignoreDuplicates: false,
    });

    if (error) {
      if (isTimeoutLikeError(error)) {
        return NextResponse.json(
          { error: "Database timeout. Please retry.", code: "DB_TIMEOUT" },
          { status: 504 }
        );
      }

      return NextResponse.json({ error: "Failed to sync inventory" }, { status: 500 });
    }

    revalidateTag("inventory");

    return NextResponse.json({ success: true, synced: inventoryRows.length }, { status: 200 });
  } catch (error) {
    if (isTimeoutLikeError(error)) {
      return NextResponse.json(
        { error: "Database timeout. Please retry.", code: "DB_TIMEOUT" },
        { status: 504 }
      );
    }

    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Server error" },
      { status: 500 }
    );
  }
}
