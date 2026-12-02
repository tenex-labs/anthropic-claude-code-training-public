# SPEC · NWP-101 — Payments export: choose columns and scope

> Written before any code. Load it as context when you build: `@docs/specs/NWP-101-export-options.md`

**Ticket:** [NWP-101](../tickets/NWP-101.md)
**Author:** Assignee, drafted with Claude Code
**Status:** building

## Problem

Ops exports the payments table several times a day, but every file carries every column, card last-four included, and only the current filter. Anything sent to a merchant is cleaned by hand first: 3–4 hours a month, and one near-miss where an unedited file almost went to the wrong merchant.

## Current state

All paths are under `build-battle/merchant-console/`.

- `src/app/payments/page.tsx` — the Export button is a plain link to `/api/payments/export` carrying the page's search params.
- `src/app/api/payments/export/route.ts` — runs `parseFilters`, `filterPayments`, `sortPayments` and writes `toCsv(rows)` with a fixed column set. It does not paginate, so it already exports every matching row.
- `src/lib/csv.ts` — `EXPORT_COLUMNS` (ten names, `last4` included), `toCsv(payments, columns)` which already honours a column list and order, `exportFilename()` which stamps only the date.
- `src/data/queries.ts` — `parseFilters` is the allowlist for filter params; the one query builder.
- `src/app/api/payments/route.ts` — returns `{ rows, total, page, pageCount }`, so it can supply the pre-download row count.
- `src/components/` — no Dialog; `Drawer.tsx` shows the Radix Dialog pattern and `@radix-ui/react-dialog` is installed.
- The ticket worries a browser-built export would ship one page only. The current export does not have that bug; keeping the export server-side preserves that.

## Domain rules

| Rule | Source | What breaks if ignored |
| --- | --- | --- |
| Validate column names server-side; never interpolate them | `docs/tickets/NWP-101.md`, `merchant-console/CLAUDE.md` | A crafted column name reaches a query or filename |
| One query builder | `merchant-console/CLAUDE.md` | Table and export disagree about which payments match |
| Money is integer minor units, formatted once at the edge | `merchant-console/CLAUDE.md`, `.claude/rules/money.md` | Amounts drift or are formatted twice |
| Dialogs are operable: labels, accessible name, focus in and back, Escape | `.claude/rules/components.md` | Keyboard and screen-reader users cannot export |

## Approach

Keep the export a server route. The route gains two validated params, `scope` (`filter` or `all`) and `columns` (a comma-separated list checked against `EXPORT_COLUMNS`), and still selects rows through `filterPayments` and `sortPayments`. Validation and the filename live in `src/lib/csv.ts` so they are unit-tested beside the serializer. The Export button opens a dialog that picks columns and scope, shows the row count from `GET /api/payments`, and downloads by linking to the route.

**Considered and rejected:** building the CSV in the browser from the table data. It would export only the visible page and duplicate the serializer.

## File map

| File | Add or change | Why |
| --- | --- | --- |
| `src/lib/csv.ts` | Change | Default columns without `last4`, column-list parser, filename label |
| `src/app/api/payments/export/route.ts` | Change | Read and validate `scope` and `columns`, 400 on bad input, scoped filename |
| `src/components/Dialog.tsx` | Add | Radix Dialog primitive following `Drawer.tsx` |
| `src/app/payments/export-dialog.tsx` | Add | Column checkboxes, scope choice, row count, Download |
| `src/app/payments/page.tsx` | Change | Render the dialog instead of the bare link |
| `src/lib/csv.test.ts` | Change | Column selection, default excludes last four, empty selection, filename |

## Plan

1. **Helpers in `csv.ts`** — done when: the parser returns defaults without `last4`, keeps requested order, rejects empty and unknown lists.
2. **Route handler** — done when: `curl` with `columns=id,amount&status=disputed` returns those two columns and `payments-disputed-<date>.csv`, and bad input returns 400 JSON.
3. **Dialog and page** — done when: the dialog opens from Export, shows a row count that changes with scope, and Download is disabled with no columns.
4. **Tests** — done when: `npm test` passes with the new cases.

## Verification

| Acceptance criterion | How it is proven |
| --- | --- |
| Choose columns; last-four off by default | Unit test on default columns; dialog opens with last-four unchecked |
| Scope current filter or all, default current, row count visible | Dialog shows count from `GET /api/payments`; `scope=all` count equals the unfiltered total |
| Filename reflects scope and date | Unit test `payments-disputed-YYYY-MM-DD.csv`; `curl -I` on the route |
| Minor units internally, formatted once, currency column | Existing `toCsv` tests still pass unchanged |
| No columns disables Download | Dialog check; route also rejects an empty list with 400 |

## Risks

- Changing `exportFilename`'s signature could break its existing test. Mitigation: the label is an optional second argument.
- The row count is fetched separately from the download, so a write in between could change the number. Acceptable for an in-memory store with no concurrent writers.

## Out of scope

- `sortPayments` compares amounts as strings (`src/data/queries.ts`); separate bug.
- `page.tsx` builds its own filter object instead of calling `parseFilters`; separate cleanup.

## Open questions

- None blocking. If ops wants the column choice remembered between exports, that is a follow-up.
