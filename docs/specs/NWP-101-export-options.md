# SPEC · NWP-101 — Payments export: let ops choose columns and scope

> Written before any code. Generated with `/spec`, then edited by a human.
> Load it as context when you build: `@docs/specs/NWP-101-export-options.md`

**Ticket:** [NWP-101](../tickets/NWP-101.md)
**Author:** drafted with `/spec`, awaiting human review
**Status:** draft

## Problem

Ops exports the payments table several times a day, and the export is fixed: every column, current filter only. Card last-four is in every file, so anything going to a merchant is cleaned by hand first. Dana's team puts that at 3–4 hours a month, and an unedited file nearly went to the wrong merchant last quarter.

## Current state

Paths are relative to `build-battle/merchant-console/`.

- `src/app/api/payments/export/route.ts` — `GET` runs `parseFilters`, then `filterPayments` and `sortPayments` (no pagination), and returns `toCsv(rows)` with `exportFilename()`. It reads no `columns` or `scope` parameter and has no error path.
- `src/lib/csv.ts` — `EXPORT_COLUMNS` is the ten-column allowlist, `last4` included. `toCsv(payments, columns = EXPORT_COLUMNS)` already accepts a column list and honours its order; nothing calls it with one. `exportFilename(date)` returns `payments-<UTC date>.csv` with no scope. The `amount` cell uses `formatMoney` from `src/lib/money.ts`; `currency` is already its own column.
- `src/lib/csv.test.ts` — nine tests pin escaping, column order, and the filename. Its header says they should still pass after this ticket.
- `src/data/queries.ts` — the one query builder. `parseFilters` allowlists status, sort, and direction.
- `src/app/payments/page.tsx` — a server component. The Export button is a plain link to `/api/payments/export?<current query>`. The page already has `total` for the current filter from `queryPayments`.
- `src/app/payments/filter-bar.tsx` — the client-component pattern to follow; filter state lives only in the URL.
- **Mismatch:** `.claude/rules/components.md` lists a Dialog in `src/components/`. There is none. `Drawer.tsx` is built on `@radix-ui/react-dialog`, which is installed. There is no Checkbox primitive either.
- **Noticed, not ours:** `sortPayments` in `src/data/queries.ts` compares amounts as strings, so an export sorted by amount is misordered. Left alone; see Out of scope.

## Domain rules

| Rule | Source | What breaks if ignored |
| --- | --- | --- |
| "Column names arrive from the client, so **validate them server-side**." | Ticket notes | An arbitrary string reaches the serializer or a header |
| "Anything from the client … is checked against an allowlist before it reaches a query, a filename, or the store." | `CLAUDE.md` §4 | Search text or a bad status lands in `content-disposition` |
| "One query builder. … A second implementation is a bug, not a shortcut." | `CLAUDE.md` §3 | The export and the table disagree about what matches |
| "Building this in the browser exports the current page only" | Ticket notes | 20 rows ship instead of the full result |
| "Money is integer minor units. … Format once, at the edge, next to its currency code." | `CLAUDE.md` §1 | Amounts drift, or ship without a currency |
| "Return the same error shape everywhere … a message safe to show a user." | `.claude/rules/api-routes.md` | The dialog cannot show why a request failed |
| "Every input has a label, the dialog has an accessible name, focus moves into it and returns on close, Escape closes it." | `.claude/rules/components.md` | Ops cannot drive the dialog by keyboard |

## Approach

The server keeps building the file. The route gains two validated parameters, `columns` and `scope`; the column parsing and the default set live beside the allowlist in `src/lib/csv.ts`, so they are unit-testable in the existing test file. The Export link becomes a client dialog that holds the selection in local state and renders Download as a link to the route. Row counts for both scopes are computed by the page through the query builder and passed in as props, so the dialog fetches nothing.

**Considered and rejected:** building the CSV in the browser from the rows on screen. It needs no route change, but the table is paginated, so it would export one page, and it would move column enforcement to the client.

## File map

| File | Add or change | Why |
| --- | --- | --- |
| `src/lib/csv.ts` | Change | Default column set without `last4`; a column-list parser that returns columns or a user-safe message; scope-aware `exportFilename` |
| `src/app/api/payments/export/route.ts` | Change | Read and validate `columns` and `scope`; 400 with `{ message }` on bad input; skip filters when scope is all |
| `src/lib/csv.test.ts` | Change | Tests for subset-in-order, default excludes `last4`, empty selection, unknown column, filename |
| `src/components/Dialog.tsx` | Add | Tremor-style primitive on the installed Radix dialog, mirroring `Drawer.tsx` |
| `src/app/payments/export-dialog.tsx` | Add | Client component: column checkboxes, scope choice, row count, Download |
| `src/app/payments/page.tsx` | Change | Swap the Export link for the dialog; pass both row counts and the filter query |

## Plan

1. **Column parsing and filename in `csv.ts`** — done when: existing nine tests still pass.
2. **Route handler validation** — done when: `curl` returns only requested columns in order, omits `last4` by default, returns 400 for an unknown or empty `columns`, and `scope=all` ignores filters.
3. **Baseline `npm test`** — done when: green.
4. **Dialog primitive and export dialog, wired into the page** — done when: the dialog opens from Export, Escape closes it, and Download fetches the file.
5. **New tests in `csv.test.ts`** — done when: `npm test` is green with the added cases.
6. **`npm run build` and `npm run lint`** — done when: both clean.

## Verification

| Acceptance criterion | How it is proven |
| --- | --- |
| Choose columns; last-four off by default | Unit tests for the default set and subset order; `curl` with no `columns` shows no `last4` header; checkbox unticked on open |
| Scope: current filter or all; count visible | With `status=disputed`, dialog shows the disputed count, switching scope shows the full count; `curl` line counts match both |
| Filename reflects scope and date | Unit test on `exportFilename`; `content-disposition` from `curl -I` |
| Minor units inside, formatted once, currency own column | Existing `$250.00` tests unchanged; `amount` still goes through `formatMoney` only |
| No columns disables Download | Untick everything in the browser: Download is disabled; server returns 400 for `columns=` |

## Risks

- A Radix dialog inside a server page needs a client boundary; the dialog file carries `"use client"` and the page stays a server component.
- Vitest has no DOM, so the dialog is verified in the browser, not by a test.
- Filename scope label must come only from allowlisted values (a status, `filtered`, or `all`), never from search text.

## Out of scope

- The string-compare amount sort in `src/data/queries.ts`. Related NWP-102 asks for diagnosis before fixes.
- Saving a user's column preference, new columns, or formats other than CSV.
- A component test harness for `vitest.config.ts`.

## Open questions

- **Amount without currency.** The money rule says every amount travels with its currency. Recommendation: the dialog ticks and locks `currency` whenever `amount` is ticked, and the route rejects `amount` without `currency`.
- **Filename when the filter is a merchant or a search, not a status.** Recommendation: `payments-filtered-<date>.csv`; `payments-<status>-<date>.csv` when a status is set; `payments-all-<date>.csv` for all payments or no filter.
- **Unknown column: reject or drop?** Recommendation: reject with 400, so a typo never yields a quietly different file.
