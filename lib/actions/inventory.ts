"use server";

import { unstable_cache } from "next/cache";
import { createServiceSupabaseClient } from "@/lib/supabase";
import type { Inventory } from "@/types/database";

async function fetchInventoryInternal(): Promise<Inventory[]> {
  const supabase = createServiceSupabaseClient();

  const { data, error } = await supabase
    .from("inventory")
    .select("id, sku, name, vintage, region, price, stock, image_url, category, metadata")
    .order("vintage", { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch inventory: ${error.message}`);
  }

  return (data ?? []) as Inventory[];
}

const getCachedInventory = unstable_cache(fetchInventoryInternal, ["inventory:all"], {
  tags: ["inventory"],
  revalidate: 300,
});

export async function getInventory(): Promise<Inventory[]> {
  return getCachedInventory();
}
