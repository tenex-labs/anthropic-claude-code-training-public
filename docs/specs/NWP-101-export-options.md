# SPEC · NWP-101 — Payments export: choose columns and scope

> Load it as context when you build: `@docs/specs/NWP-101-export-options.md`

**Ticket:** [NWP-101](../tickets/NWP-101.md)
**Author:** Divik Verma
**Status:** building

## Problem

Ops exports the payments table several times a day, and every file has every column, including the card last four. Dana's team spends 3–4 hours a month cleaning files by hand, and last quarter an unedited file nearly went to the wrong merchant.

## Current state

Paths are relative to `build-battle/merchant-console/`.

- `src/app/api/payments/export/route.ts` — filters and sorts through the shared builder and exports every matching row. It ignores any requested columns or scope.
- `src/lib/csv.ts` — `toCsv` already accepts a column list, but the route never passes one. `exportFilename` stamps only the UTC date.
- `src/data/queries.ts` — `parseFilters`, `filterPayments`, `sortPayments` and `queryPayments` are the one query builder.
- `src/app/payments/page.tsx` — Export is a plain link that forwards the whole page query, including `from` and `to`, which the table itself ignores.
- `src/components/Drawer.tsx` — an accessible side panel built on Radix Dialog. `.claude/rules/components.md` lists a Dialog component, but there is no such file.

## Domain rules

| Rule | Source | What breaks if ignored |
| --- | --- | --- |
| "Validate them server-side" | Ticket | Unchecked column names reach the export |
| "Format once, at the edge" | `docs/ORG-STANDARDS.md` #2 | Amounts are formatted twice or drift |
| "One query builder" | `docs/ORG-STANDARDS.md` #6 | The table and the file disagree |
| Allowlist anything that reaches "a query, a filename, or the store" | `docs/ORG-STANDARDS.md` #7 | Client text ends up in a response header |

## Approach

The server owns the rules: the route checks `columns` and `scope` against allowlists and answers 400 when either is invalid. The drawer only builds a URL. With no `columns`, the export uses a default set without last four, so old links become safe too.

**Considered and rejected:** building the CSV in the browser, because the page holds only 20 rows. Also a new Dialog component, because Drawer already gives the same keyboard and screen reader behavior.

## File map

| File | Add or change | Why |
| --- | --- | --- |
| `src/lib/csv.ts` | Change | Default columns, column validation, scope in the filename |
| `src/lib/csv.test.ts` | Change | Column selection tests |
| `src/app/api/payments/export/route.ts` | Change | Read and validate `columns` and `scope` |
| `src/app/api/payments/export/route.test.ts` | Add | Validation, row counts, filenames |
| `src/app/payments/export-drawer.tsx` | Add | The options panel |
| `src/app/payments/page.tsx` | Change | Replace the link, pass counts and applied filters |
| `src/components/Drawer.tsx` | Change | Give the icon-only close button an accessible name |

## Plan

1. **Validation and route** — done when: route tests pass for valid, missing and invalid input.
2. **Drawer** — done when: it opens from `/payments` and downloads the chosen file.
3. **Column tests** — done when: `npm test` passes with the new cases.

## Verification

| Acceptance criterion | How it is proven |
| --- | --- |
| Choose columns, last four off by default | `csv.test.ts`, `route.test.ts`, and the drawer in the browser |
| Choose scope, count visible before download | `route.test.ts`; compare the drawer's count with the file's rows |
| Filename has scope and date | `route.test.ts` |
| Amounts formatted once, currency separate | Existing `csv.test.ts` cases still pass |
| No columns disables Download | Browser check; the server also answers 400 |

## Risks

- Saved links without `columns` stop including last four. This is intended; call it out in the PR.
- The filename date is UTC, so it can be a day ahead of a North American user's clock.

## Out of scope

- Sorting by amount compares numbers as text in `src/data/queries.ts`. The payments page never sorts by amount.
- Daily totals and timezone reports: NWP-102.

## Open questions

- None.
