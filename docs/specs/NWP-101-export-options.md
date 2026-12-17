# SPEC · NWP-101 — Payments export: let ops choose columns and scope

> Written before any code, then reviewed by a human.
> Load it as context when you build: `@docs/specs/NWP-101-export-options.md`

**Ticket:** [NWP-101](../tickets/NWP-101.md)
**Author:** Emilio, with Claude Code
**Status:** building

## Problem

Ops exports the payments table several times a day, and every file carries every column, including the card last four. Anything sent to a merchant is cleaned by hand first: 3–4 hours a month, and one near-miss last quarter. Ops needs to pick the columns and the scope before downloading.

## Current state

- `build-battle/merchant-console/src/app/payments/page.tsx:69` — Export is a plain `<a href>` to `/api/payments/export?<current query>`. No dialog, no options.
- `src/app/api/payments/export/route.ts` — `GET` runs `parseFilters` → `filterPayments` → `sortPayments` and returns `toCsv(rows)` with `exportFilename()`. It skips `paginate`, so the file already holds every filtered row, not one page.
- `src/data/queries.ts:18` — `parseFilters` allowlists `status`, `sort`, `direction`, `page`. This is the query builder the ticket says to reuse.
- `src/lib/csv.ts:13` — `EXPORT_COLUMNS` (10 columns, `last4` included). `toCsv(payments, columns = EXPORT_COLUMNS)` already writes a given subset in the given order. `exportFilename(date)` returns `payments-YYYY-MM-DD.csv` (UTC date), with no scope.
- `src/lib/csv.ts:52` — `amount` is written with `formatMoney` (`$250.00`), and `currency` is already its own column.
- `src/app/api/payments/route.ts` — `GET /api/payments` returns `{ rows, total, page, pageCount }`. No page calls it today; the table calls `queryPayments` on the server.
- Ticket vs code: the note about SQL does not apply literally, because there is no database. The store is an in-memory array (`src/data/store.ts`). The risk it points at still holds: column names come from the client and must be allowlisted on the server.
- Rules vs code: `.claude/rules/components.md` lists a `Dialog` component, but `src/components/` has none. `Drawer.tsx` is the Radix dialog primitive with title, body and footer, so it is what this change uses.

## Domain rules

| Rule | Source | What breaks if ignored |
| --- | --- | --- |
| "Anything from the client — column names, currencies, limits, statuses — is checked against an allowlist before it reaches a query, a filename, or the store." | `merchant-console/CLAUDE.md` | Arbitrary strings reach the CSV header and the filename |
| "Payment filtering goes through the builder behind `GET /api/payments`. A second implementation is a bug, not a shortcut." | `merchant-console/CLAUDE.md` | Export and table disagree on which rows match |
| "Money is integer minor units… Format once, at the edge, next to its currency code." | `merchant-console/CLAUDE.md` | Amounts drift or get double-formatted |
| "Return the same error shape everywhere: a status code that means what it says, and a body with a message safe to show a user." | `.claude/rules/api-routes.md` | The dialog cannot show why a download failed |
| "Every input has a label, the dialog has an accessible name, focus moves into it and returns on close, Escape closes it." | `.claude/rules/components.md` | Keyboard and screen-reader users cannot export |

## Approach

The server stays the only place that decides what goes in the file. `csv.ts` gains `DEFAULT_EXPORT_COLUMNS` (every column except `last4`), `parseExportColumns`, which checks requested names against `EXPORT_COLUMNS` and keeps their order, and a filename that carries the scope. The export route reads `columns` and `scope`, rejects anything unknown with a 400, and runs the same builder as today. For `scope=all` it drops the filters but keeps the sort. A client `ExportDialog` on `/payments` (built on `Drawer`) holds the checkboxes and the scope choice. It gets the row count from `GET /api/payments`, which already returns `total` from the same builder. Download is a link to the export route, disabled when no column is ticked.

**Considered and rejected:** building the CSV in the browser from the rows on screen. The table is paginated, so that exports 20 rows — the bug the ticket warns about — and it moves the column allowlist to the client. Also rejected: silently dropping unknown column names. A 400 makes a broken client visible instead of shipping a file that is quietly missing a column.

## File map

| File | Add or change | Why |
| --- | --- | --- |
| `src/lib/csv.ts` | Change | `DEFAULT_EXPORT_COLUMNS`, `parseExportColumns`, scope-aware `exportFilename` |
| `src/app/api/payments/export/route.ts` | Change | Read and validate `columns` and `scope`; 400 with `{ message }` on bad input |
| `src/app/payments/export-dialog.tsx` | Add | Client dialog: columns, scope, row count, Download |
| `src/app/payments/page.tsx` | Change | Replace the Export link with `ExportDialog` |
| `src/lib/csv.test.ts` | Change | Tests for column selection, the default without `last4`, an empty selection and the filename |

## Plan

1. **Column and filename helpers in `csv.ts`.** Done when: `parseExportColumns(["amount","id"])` returns `["amount","id"]`, `parseExportColumns(null)` returns the defaults without `last4`, unknown names are reported, and `exportFilename({ scope: "filter", status: "disputed" }, date)` returns `payments-disputed-2026-08-13.csv`.
2. **Route handler.** Done when: `curl "/api/payments/export?columns=id,amount&status=disputed"` returns two columns and the filename `payments-disputed-<today>.csv`. `columns=` (empty) or `columns=id,pan` returns 400 with a message. `scope=all` returns all 1,658 rows.
3. **Dialog.** Done when: on `/payments?status=disputed` Export opens a titled dialog with every column ticked except card last four and "Current filter" selected. It shows the matching row count, switching to "All payments" shows 1,658, unticking every column disables Download, and Escape closes it with focus back on Export.
4. **Tests.** Done when: `npm test` passes with the new cases in `src/lib/csv.test.ts`, and the existing tests pass unchanged.

## Verification

| Acceptance criterion | How it is proven |
| --- | --- |
| Ops chooses columns; card last four off by default | Dialog check in the browser; test that `DEFAULT_EXPORT_COLUMNS` and `parseExportColumns(null)` exclude `last4`; `curl` without `columns` has no `last4` header |
| Scope: current filter (default) or all; row count visible before download | Dialog shows the count from `GET /api/payments` for both scopes; `curl scope=all` returns 1,658 rows |
| Filename reflects scope and date | Test on `exportFilename`; `content-disposition` header from `curl` |
| Amounts in minor units internally, formatted once, currency in its own column | Unchanged `formatMoney` call at serialisation; existing amount tests still pass |
| Deselecting every column disables Download | Browser check; route returns 400 for an empty `columns`; test that an empty selection parses to `[]` |

## Risks

- **Row count and file disagree** if the dialog builds its count query differently from the export. Both send the same query string to routes that both call `parseFilters`.
- **Changing `toCsv`'s default** would break the existing header test. The default stays `EXPORT_COLUMNS`; only the route uses `DEFAULT_EXPORT_COLUMNS`.
- **`page` in the query string** reaches the export. It is ignored there, because the route does not paginate.

## Out of scope

- Persisting a user's column choice between visits.
- The table ignoring `sort` and `direction` from the URL (`page.tsx` does not use `parseFilters`). Noted, not fixed here.
- Persistence (NWP-203).

## Open questions

- **Amount format.** The ticket wants amounts "formatted once on the way out, with currency in its own column". Today `amount` is `$250.00` and `currency` is `USD`, and the existing tests pin that. Plan: keep it. Alternative: write `250.00` without the symbol.
- **Filename date.** The ticket's example `payments-disputed-2026-08-13.csv` matches the seed date (`GENERATED_AT`). Plan: keep the export day in UTC, as `exportFilename` does today.
- **Filename label when the filter is not a status.** Plan: `payments-all-…` for all payments, `payments-<status>-…` when a status is set, and `payments-filtered-…` otherwise.
