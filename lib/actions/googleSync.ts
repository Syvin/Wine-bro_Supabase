import { revalidateTag } from "next/cache";
import { fetchInventoryFromGoogleSheet } from "@/lib/google/sheets";
import { createServiceSupabaseClient } from "@/lib/supabase";

export async function syncInventoryFromGoogleSheet(): Promise<number> {
  const supabase = createServiceSupabaseClient();
  const inventoryRows = await fetchInventoryFromGoogleSheet();

  if (inventoryRows.length === 0) {
    return 0;
  }

  const { error } = await supabase.from("inventory").upsert(inventoryRows, {
    onConflict: "sku",
    ignoreDuplicates: false,
  });

  if (error) {
    throw error;
  }

  revalidateTag("inventory");

  return inventoryRows.length;
}
