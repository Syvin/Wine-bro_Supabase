# Wine Bros — inventory backend

Backend for a wine retailer's online catalogue. Supabase (PostgreSQL) is the
source of truth; Google Sheets stays the place the shop staff actually edit
stock, and the two are kept in sync.

**Stack:** Next.js 15 (App Router, Server Actions) · TypeScript · Supabase /
PostgreSQL · Google Sheets API v4 (`googleapis`) · Zod

## What it does

| Route / module | Purpose |
|---|---|
| `POST /api/sync/google-inventory` | Pulls the inventory sheet and upserts it into the `inventory` table (optionally protected by a shared token) |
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
