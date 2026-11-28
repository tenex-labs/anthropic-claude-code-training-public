# Northwind Payments — Merchant Console

The internal tool support and ops staff use to look up a payment, refund it, work the dispute queue, and issue virtual cards.

Northwind Payments is fictional. Every merchant, cardholder, amount, and card in this app is generated.

## Run it

```bash
npm install
npm run dev
```

No database, no seed step, no Docker. The app runs at http://localhost:3000, and `/` redirects to `/overview`.

```bash
npm test                                          # Vitest, Node environment, no DOM, under a second
npx vitest run src/lib/csv.test.ts                # one file
npx vitest run src/lib/csv.test.ts -t "toCsv"     # tests whose name matches
npm run test:watch
npm run lint                                      # next lint
npx tsc --noEmit                                  # type check (there's no script for it)
```

Vitest only picks up `src/**/*.test.ts`, so a `.test.tsx` file is silently skipped.

## Data lives in memory

Seed data is generated in code by `generate()` in `src/data/generate.ts` and loaded into the store (`src/data/store.ts`) at boot. Route handlers read and write that store. The store is kept on `globalThis`, so it survives hot reloads.

- Writes last for the life of the dev server and vanish on restart. That is expected.
- Persistence is tracked separately as NWP-203. **Do not add a database, an ORM, or migrations.**
- If you need more seed data, extend the generator. Never edit seed data to make a failing case disappear.
- **"Now" is fixed.** All data is dated relative to `GENERATED_AT` (2026-08-13 UTC) in `generate.ts`, and metrics, analytics and dispute deadlines measure time from it. Use `GENERATED_AT`, not `new Date()`, for "today", or new code will disagree with the rest of the app.

## Where the rest of the context lives

This file loads every session, so it stays short. Detail that only matters once you open a particular kind of file lives in `.claude/rules/` and loads when you do:

| Rule | Applies to |
| --- | --- |
| `money.md` | `src/lib/`, `src/app/api/`, `src/data/` |
| `api-routes.md` | `src/app/api/` |
| `cards.md` | anything card-related |
| `components.md` | `src/components/`, `src/app/` |

## Conventions

These four explain most of the code, and breaking them is how bugs get in here.

1. **Money is integer minor units.** `$250.00` is `25000`. No floats, no strings with currency symbols. Format once, at the edge, next to its currency code.
2. **Storage and bucketing are UTC.** Display converts to the merchant's timezone. Nothing else does.
3. **One query builder.** Payment filtering goes through the builder behind `GET /api/payments`. A second implementation is a bug, not a shortcut.
4. **Validate on the server.** Anything from the client — column names, currencies, limits, statuses — is checked against an allowlist before it reaches a query, a filename, or the store.

## Card rules

- Generated numbers use the `4242` test BIN and a valid Luhn check digit. Nothing here may resemble a real PAN.
- The full number is returned exactly once, in the creation response. After that, last four only.
- Status is a state machine: `active ⇄ frozen`, either to `cancelled`, and `cancelled` is terminal.

## Layout

| Path | What lives there |
| --- | --- |
| `src/app/` | Console routes: overview, payments, disputes, payouts. Cards is NWP-201 and does not exist yet |
| `src/app/api/` | Route handlers |
| `src/data/` | Types, the data generator, the in-memory store, and the query builder (`queries.ts`) |
| `src/components/` | Tremor-based primitives and the console's own components |
| `src/lib/` | Money, date, and CSV helpers, each with a `.test.ts` beside it. Read these before touching an amount |

## How payment queries flow

`src/data/queries.ts` is the one query builder:

- `parseFilters(searchParams)` checks status, sort and direction against allowlists. Route handlers call it rather than reading params themselves.
- `filterPayments` → `sortPayments` → `paginate`, chained by `queryPayments`. List views use `queryPayments` (20 rows per page).
- The CSV export (`src/app/api/payments/export/route.ts`) calls `filterPayments` and `sortPayments` but not `paginate`, so it gets every matching row, then serializes with `toCsv` in `src/lib/csv.ts`.
- The export takes `columns` (comma-separated, checked against `EXPORT_COLUMNS`; card `last4` is off by default) and `scope` (`filtered` or `all`). Those options, their parsers and the filename live in `src/lib/export-options.ts`, which has no runtime imports so the browser can use it. Keep it that way; `csv.ts` is server-only.
- On `/payments`, Export opens `ExportDialog` (`src/components/ui/payments/`). The page passes it the row counts from the same builder, and the dialog builds the link with `buildExportHref`.

## Before you push

Run `npm test`, then `/ship-ready`. The skill checks the rules above, not just formatting.

## Milan Release Standards

- **Test evidence before merging.** Every change needs proof it was tested, such as `npm test` output or the manual steps checked, recorded in the PR before it is merged.
- **No direct commits to `main`.** Work on a ticket branch and merge through a pull request.
- **One-line business impact summary in every PR.** State in plain language who benefits and how, e.g. "Ops can drop card last-four from merchant exports, removing hours of manual cleanup."
