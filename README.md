# Wine Bros — inventory backend

Backend for a wine retailer's online catalogue. Supabase (PostgreSQL) is the
source of truth; Google Sheets stays the place the shop staff actually edit
stock, and the two are kept in sync.

**My role:** I built this backend on contract at HildrStudios for its client Wine Bros, and it runs the live catalogue of 10,000+ products.

## Why it's built this way

- **The sheet stays the editing tool.** Staff already manage stock in Google Sheets, so the database follows the sheet instead of forcing a new admin screen on them. A webhook runs the same sync when stock changes.
- **Nothing reaches the database unchecked.** Every inquiry is parsed with Zod first, and row-level security is on for both tables, so only the server can read or write them.
- **The schema lives in plain SQL migrations**, including the indexes added after the catalogue's common lookups showed up as slow, so anyone can rebuild the database from the repo.

**Stack:** Next.js 15 (App Router, Server Actions) · TypeScript · Supabase /
PostgreSQL · Google Sheets API v4 (`googleapis`) · Zod

## What it does

| Route / module | Purpose |
|---|---|
| `POST /api/sync/google-inventory` | Pulls the inventory sheet and upserts it into the `inventory` table (protected by the `GOOGLE_SYNC_TOKEN` shared secret, sent as `x-sync-token`) |
| `POST /api/webhook/stock-update` | Webhook that triggers the same sheet-to-database sync when stock changes |
| `POST /api/inquiry` | Validates a customer inquiry, stores it in `inquiries`, and appends it to an inquiries sheet |
| `lib/google/sheets.ts` | Typed Sheets client (service-account auth) |
| `lib/actions/` | Server Actions for inventory reads and the sync |

Inquiry payloads are validated with Zod before they touch the database.

## Database

`supabase/migrations/` holds the schema as plain SQL:

- `inventory` and `inquiries` tables with row-level security enabled
- metadata columns and constraints added in a follow-up migration
- performance indexes for the catalogue's common lookups

## Running it

```bash
npm install
cp .env.example .env.local   # fill in Supabase + Google service-account values
npm run dev
npm run typecheck
```

`.env.example` lists every variable; no real credentials are in this repo.
