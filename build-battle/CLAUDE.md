# Build Battle: Repo Rescue

The exercise wrapper. The application itself lives in `merchant-console/` and has its own CLAUDE.md with the codebase conventions — read that one before writing code.

## What you are doing here

Taking one ticket end to end in a codebase you did not write, in 40 minutes, then submitting it as a pull request to be scored.

- Tickets: `docs/tickets/` at the repository root, for example `NWP-101.md` (export options) or `NWP-201.md` (issue virtual cards). `<TICKET>` below means the one you are working
- Your plan goes in: `docs/specs/`
- App: `merchant-console/` — read its CLAUDE.md before writing code

## The order that works

1. `@docs/tickets/<TICKET>.md` — read it, including any notes and out-of-scope list
2. `/spec docs/tickets/<TICKET>.md` — build the context, review what it wrote
3. `@docs/specs/<TICKET>-<slug>.md` — load the plan, then plan mode, then build
4. `/ship-ready` — check yourself
5. `/pr` — write the description
6. Commit, push, open the pull request

## What is preloaded

- Skills: `/spec`, `/pr`, `/ship-ready`
- Subagent: `bug-investigator`, read-only, for diagnosing a report before anyone edits code
- No hooks. Add your own if you want one.

## Workflow rules

- Branch from `main` using the ticket ID and a short slug: `NWP-101-export-options`, `NWP-201-issue-cards`
- Commit subjects start with the ticket ID: `NWP-101: add export options dialog`
- Read before you edit. The console already has money helpers, date helpers, and a query builder; a second implementation of any of them costs points
- Never edit seed data to make a failing case disappear
- No database, no ORM, no migrations. The store is in memory on purpose and persistence is a different ticket

## Definition of done

A pull request that states what changed, how it was verified, and which acceptance criteria it meets.
