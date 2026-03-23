export type WineCategory = "Red" | "White" | "Sparkling";

export type CurrencyCents = number;

export interface InventorySheetRow {
  id: string;
  sku: string;
  name: string;
  vintage: number;
  region: string;
  // Store currency as integer cents to avoid floating-point rounding issues.
  price: CurrencyCents;
  // Must always be a whole number of bottles.
  stock: number;
  image_url?: string | null;
  category: WineCategory;
  metadata?: Record<string, unknown> | null;
}
