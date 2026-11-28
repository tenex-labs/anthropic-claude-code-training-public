# SPEC · NWP-201 — Issue virtual cards from the console

**Ticket:** [NWP-201](../tickets/NWP-201.md) · **Status:** building · Load with `@docs/specs/NWP-201-issue-cards.md`

## Problem

Ops asks the platform team to create cards by hand, 12–20 times a week, taking hours; last month two cards got the wrong limit from a Slack thread. Ops needs to issue, list, and inspect cards in the console.

## Current state

- No card code exists: no type in `src/data/types.ts`, nothing in `src/data/store.ts`, no `/cards` route. Payment `cardBrand`/`last4` (`src/data/types.ts:31-32`) describe customer cards, not issued ones.
- Merchants carry a settlement `currency` and `timezone` (`src/data/merchants.ts`, `src/data/types.ts:14-22`): a card's currency has one right answer.
- Helpers: `formatMoney`, `parseAmountToMinorUnits` (`src/lib/money.ts`); `formatDate`, `formatInZone` (`src/lib/dates.ts`); "now" is `GENERATED_AT` (`src/data/generate.ts:58`).
- UI: `Button` (`isLoading`), `Input`, `Select`, `Table`, `Badge`, `Drawer` (Radix Dialog). `.claude/rules/components.md` lists a `Dialog` that does not exist; the Drawer is the dialog. Its close button has no accessible name (`src/components/Drawer.tsx:111-117`).
- Patterns: list `src/app/payouts/page.tsx`; detail + timeline `src/app/payments/[id]/page.tsx`; `StatusBadge`; nav `AppSidebar.tsx` + `siteConfig.ts`.
- No error shape exists on `main`; `.claude/rules/api-routes.md` requires one.

## Domain rules

| Rule | Source |
| --- | --- |
| "Money is integer minor units." Limit `1..5,000,000` | `CLAUDE.md` §1; ticket |
| "4242 test BIN and a valid Luhn check digit", generated on the server | `CLAUDE.md` Card rules; `.claude/rules/cards.md` |
| "Full number returned exactly once, in the creation response." Store last four + reference | `CLAUDE.md`; ticket rule 2 |
| "`active ⇄ frozen`, either to `cancelled`, `cancelled` is terminal", guarded on the server | `CLAUDE.md`; `.claude/rules/cards.md` |
| "Validate on the server … against an allowlist" | `CLAUDE.md` §4 |
| "Use `GENERATED_AT`, not `new Date()`, for today" | `CLAUDE.md` |

## Approach

Pure rules (Luhn, mask, state machine, validation) in `src/lib/cards.ts`; store operations in `src/data/cards.ts`; `POST/GET /api/cards`, `GET/PATCH /api/cards/[id]` with one error helper `src/app/api/errors.ts`. Pages read the store server-side; the dialog and freeze/cancel buttons are client components calling the API then `router.refresh()`. The full number lives in one local variable and the 201 body. Every status change is an event, shown in the merchant's timezone.

Decisions: currency must equal the merchant's (preselected, server-enforced); `Idempotency-Key` makes a double submit issue one card and never re-reveal; timestamps are `GENERATED_AT` + time since boot so cards sort after seed data.

**Rejected:** storing the number behind a "revealed" flag (rule 2 forbids persisting it); form-only validation (client untrusted); seeding cards from the shared PRNG (reshuffles all seed data).

## File map

`src/data/types.ts` (Card types) · `src/lib/cards.ts` + test · `src/data/cards.ts` + test · `src/data/store.ts` (cards, idempotency, clock) · `src/app/api/cards/**`, `src/app/api/errors.ts` · `src/app/cards/page.tsx`, `src/app/cards/[id]/{page,not-found}.tsx` · `src/components/ui/cards/{IssueCardDialog,CardActions,SpendBar}.tsx` · `StatusBadge.tsx` (card statuses) · nav · `Drawer.tsx` (close label)

## Plan and verification

1. Types + `src/lib/cards.ts` — `npm test`: Luhn, BIN, transitions, every validation case.
2. Store + `src/data/cards.ts` — test: stored card has no 13+ digit run; idempotency; cancelled terminal.
3. Routes — `curl`: 201 with number once; 400 per bad input; 409 on illegal transition; 404 unknown.
4. `/cards` + dialog — browser: number shown once, then `•••• 1234` in the list.
5. `/cards/[id]` — browser: spend bar, history, freeze/unfreeze/cancel without reload.
6. `/ship-ready`, tsc, lint.

## Out of scope

Persistence (NWP-203), limit edits (NWP-202), auth, card networks, recording spend (new cards start at zero).
