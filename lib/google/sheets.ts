import { google } from "googleapis";
import { z } from "zod";
import type { InquiryInsert } from "@/types/database";
import type { WineCategory } from "@/types/inventory";

const inventoryHeaderSchema = z.object({
  sku: z.string().min(1),
  name: z.string().min(1),
  vintage: z.string().min(1),
  region: z.string().min(1),
  price: z.string().min(1),
  stock: z.string().min(1),
  category: z.string().min(1),
  image_url: z.string().optional(),
  metadata: z.string().optional(),
});

export interface GoogleInventoryRow {
  sku: string;
  name: string;
  vintage: number;
  region: string;
  price: number;
  stock: number;
  category: WineCategory;
  image_url: string | null;
  metadata: Record<string, unknown> | null;
}

function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function getSheetsClient() {
  const clientEmail = getRequiredEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL");
  const privateKey = getRequiredEnv("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY").replace(/\\n/g, "\n");

  const auth = new google.auth.JWT({
    email: clientEmail,
    key: privateKey,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  return google.sheets({ version: "v4", auth });
}

function normalizeCategory(raw: unknown): WineCategory {
  const value = String(raw ?? "").trim().toLowerCase();

  if (value === "red") {
    return "Red";
  }
  if (value === "white") {
    return "White";
  }
  if (value === "sparkling") {
    return "Sparkling";
  }

  throw new Error(`Invalid category value in Google Sheet: ${String(raw)}`);
}

function toNumber(raw: unknown, field: string): number {
  const value = typeof raw === "number" ? raw : Number(String(raw).trim());
  if (!Number.isFinite(value)) {
    throw new Error(`Invalid ${field} value in Google Sheet: ${String(raw)}`);
  }
  return value;
}

function toInteger(raw: unknown, field: string): number {
  const value = toNumber(raw, field);
  if (!Number.isInteger(value)) {
    throw new Error(`Invalid ${field} value in Google Sheet (must be integer): ${String(raw)}`);
  }
  return value;
}

function parseMetadata(raw: unknown): Record<string, unknown> | null {
  if (raw === null || raw === undefined) {
    return null;
  }

  const text = String(raw).trim();
  if (!text) {
    return null;
  }

  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    throw new Error("Invalid metadata JSON in Google Sheet");
  }

  throw new Error("Invalid metadata value in Google Sheet (must be a JSON object)");
}

export async function fetchInventoryFromGoogleSheet(): Promise<GoogleInventoryRow[]> {
  const spreadsheetId = getRequiredEnv("GOOGLE_SHEETS_INVENTORY_SPREADSHEET_ID");
  const range = process.env.GOOGLE_SHEETS_INVENTORY_RANGE ?? "Inventory!A1:Z";
  const sheets = getSheetsClient();

  const response = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range,
  });

  const rows = response.data.values ?? [];
  if (rows.length <= 1) {
    return [];
  }

  const header = rows[0].map((column) => String(column).trim().toLowerCase());
  const dataRows = rows.slice(1);

  const indexed = dataRows.map((row, rowIndex) => {
    const item: Record<string, string> = {};

    for (let i = 0; i < header.length; i += 1) {
      const key = header[i];
      if (!key) {
        continue;
      }
      item[key] = String(row[i] ?? "").trim();
    }

    const parsedHeader = inventoryHeaderSchema.safeParse(item);
    if (!parsedHeader.success) {
      throw new Error(`Invalid inventory row ${rowIndex + 2}: missing required columns`);
    }

    return {
      sku: parsedHeader.data.sku,
      name: parsedHeader.data.name,
      vintage: toInteger(item.vintage, "vintage"),
      region: parsedHeader.data.region,
      price: toNumber(item.price, "price"),
      stock: toInteger(item.stock, "stock"),
      category: normalizeCategory(item.category),
      image_url: item.image_url ? item.image_url : null,
      metadata: parseMetadata(item.metadata),
    };
  });

  return indexed;
}

export async function appendInquiryToGoogleSheet(payload: InquiryInsert): Promise<void> {
  const spreadsheetId = getRequiredEnv("GOOGLE_SHEETS_INQUIRIES_SPREADSHEET_ID");
  const range = process.env.GOOGLE_SHEETS_INQUIRIES_RANGE ?? "Inquiries!A:F";
  const sheets = getSheetsClient();

  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range,
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: {
      values: [
        [
          new Date().toISOString(),
          payload.full_name,
          payload.email,
          payload.wine_id,
          payload.message,
          payload.status ?? "new",
        ],
      ],
    },
  });
}
