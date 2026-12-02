---
name: northwind-pr
description: Write a pull request description in the Northwind team's required format — title, what changed, how it was verified, acceptance criteria ticked honestly, and what was deliberately not done — from the branch diff, the git log and the ticket, with org standards cited by number and no card numbers in it. Use when /submit needs a PR body, when the user asks for a PR description on a Northwind ticket, or invokes /northwind-pr.
---

# /northwind-pr

Write the pull request description for a Northwind ticket, in the team's required format, for the reviewer that scores it.

`/pr` is the model for the gathering steps and the honesty rules, and its rules apply here in full, so read it. Where the two differ, this skill wins. This skill fixes the format, maps it onto the repository's PR template, and adds the checks that are specific to this codebase and this grader. It is what `/submit` follows to write the body.

## Usage

```
/northwind-pr
```

Settle the **target branch** first: the branch the user named, otherwise the current one. The ticket id comes from its name (`NWP-201-issue-cards` → `NWP-201`). If it carries none, ask which ticket branch to describe before writing anything. A ticket id alone is not enough, because the diff must come from that ticket's branch.

Every path in this skill is relative to the repository root (`git rev-parse --show-toplevel`), even when the session was opened in `build-battle/`. If the target branch is not checked out, read its files with `git show <branch>:<path>` and take line numbers from that output.

**Base:** the `main` of the repository the pull request goes to. That is the `upstream` remote if there is one, otherwise `origin`. Run `git fetch <remote> main` and compare against `<remote>/main`, not the local `main`, which may be stale.

## 1. Read before you write

Nothing in the description may come from memory or intent. Read all of these first:

- `.claude/skills/pr/SKILL.md` — the gathering steps and honesty rules this skill builds on
- `git diff <remote>/main...<branch> --stat`, then the diff itself — what actually changed
- `git log <remote>/main..<branch> --oneline` — how it was sequenced
- `docs/tickets/<ticket-id>.md` — the acceptance criteria and the out-of-scope list, verbatim
- `docs/specs/<ticket-id>-*.md`, if one exists — what was planned, and where the build departed from it
- `docs/ORG-STANDARDS.md` — the ten numbered standards the reviewer cites by number
- `build-battle/merchant-console/.claude/rules/*.md` — the rules whose `paths` match files in the diff

Then go criterion by criterion through the ticket. For each one, find the code that satisfies it, or find that nothing does. If it is half done, note which half.

## 2. The required format

**Title:** `<TICKET-ID>: <what it does>`, the summary taken from the ticket title.

**Body:** every section of `.github/pull_request_template.md`, in its order, no placeholders left behind. The team's five required parts map onto it like this:

| Required part | Where it goes in the template |
| --- | --- |
| Ticket | **Ticket** — `Closes <TICKET-ID>` |
| What changed | **What changed** — one plain-language paragraph: what the app can do now that it could not before. Not a file list; the diff is one already |
| How I verified it | **How I verified it** — the actual commands run and the summary line each printed, then what was clicked and what appeared. Tick a box only for a thing that was done |
| Acceptance criteria | **Acceptance criteria** — the ticket's checkboxes copied verbatim, ticked honestly, with a one-line note on any that are partial |
| Deliberately not done | **Notes for the reviewer**, as its first list, headed **Deliberately not done** — the ticket's out-of-scope items you were asked to leave alone, anything left for a follow-up ticket, and stretch goals not attempted. One line each, with where it lives instead if you know |

**Bugs fixed along the way** stays for anything found beyond the ticket: file and root cause, not symptom. If there were none, say "None."

**Notes for the reviewer** carries, after **Deliberately not done**, the three Northwind lists in section 3: **Standards**, **Spec drift**, **Stretch**.

## 3. The Northwind checks

### Standards, cited by number

Paths in this list are given from the repository root. Correctness rules are scored apart from the acceptance criteria, and they are where a working feature loses points. For each rule below, find the line in the diff that honours it or the line that breaks it. Every row gets a line; a rule that does not apply gets "n/a".

| Rule | Standard | Where to look in the diff |
| --- | --- | --- |
| Money is integer minor units, formatted once at the edge | #1, #2 | every new amount, spend limit, total, and the component that renders it |
| Store and bucket in UTC, convert at display | #4, #5 | every new `Date`, grouping, or comparison |
| Totals equal the sum of their parts, never across currencies | #3 | every new total or rollup |
| One query builder | #6 | any new filtering or sorting of payments |
| Validate on the server against an allowlist | #7 | every value a route handler reads from the request |
| New code matches the files around it | #9 | naming, layout and component choice in new files |
| No debris | #10 | `console.log`, commented-out code, TODOs |
| Card numbers masked everywhere but the creation response | #8 | list and detail payloads, stored records, client state, logs, tests |
| `4242` test BIN with a valid Luhn check digit, generated on the server | `rules/cards.md` | the generator and its test |
| Status state machine guarded on the server | `rules/cards.md` | the transition handler, not only the UI |

Write it as a list headed **Standards**, one line per row of the table:

```
#7 — currency and limit checked against an allowlist, build-battle/merchant-console/src/app/api/cards/route.ts:41
#8 — list route strips the number, build-battle/merchant-console/src/app/api/cards/route.ts:88; the creation response is the only place it appears
#6 — n/a, no payment filtering in this change
```

Item number, file, line. That is the form the reviewer uses. If you broke one, say so in the same list. Do not stop to fix it while writing; finish the description, fix it, then run `/northwind-pr` again.

### Spec drift

Part of the context-and-planning score is whether the code matches the spec. Compare the spec's **File map** and **Plan** with the diff and list each departure with its reason: a file the spec named that was not touched, a file touched that the spec did not name, a step skipped or done differently. "No drift" is a fine answer when it is true. If there is no spec, say so in one sentence and do not write one now to cover the gap.

### Stretch

The ticket's acceptance criteria are the core score; stretch goals are scored separately and are worth far less. Stretch goals you attempted go in a list headed **Stretch**, each marked done or not done. The ones not attempted belong under **Deliberately not done**. An unfinished stretch goal never appears as a met criterion.

Ties break on tests, then keyboard and screen-reader behaviour, then the smaller diff. When you have evidence for one of those, state it in a line.

## 4. Verification evidence, with nothing that resembles payment data

- **Never claim a step that was not run.** If `npm test` was not run, the box stays unticked and the words do not appear. The grader checks claimed verification against the diff, and a claim it cannot find costs more than the box was worth.
- **Never paste a full card number**, not even a generated `4242` one. Write it as `•••• 4242`. The creation response is the only place a full number may appear, and a pull request is not that response.
- **Amounts carry a currency.** Write them the way the console shows them (`$250.00 USD`) or as minor units with the word (`25000 minor units`). Never a bare float.
- **`/ship-ready` output is evidence** if you ran it: paste its pass/fail lines.

## 5. Write it to a file and hand it back

- Write the body to a temporary file outside the working tree. Never inside the repository, never committed. Print the path, then the body.
- When `/submit` called this skill, stop there: `/submit` opens or refreshes the pull request.
- Otherwise offer the command and ask before running it. Opening the pull request is the user's call.

```bash
gh pr create --title "<TICKET-ID>: <what it does>" --body-file <file>
```

## Rules

- **Facts from the diff, the log and the ticket.** Not from what you meant to do.
- **Every standards citation carries an item number, a file, and a line.** "Follows the money rule" is not a citation.
- **Nothing resembling payment data.** No full card numbers, no bare floats, no invented cardholders beyond what the seed data already contains.
- **Name the misses yourself.** An unmet criterion, a broken rule, or a skipped spec step stated plainly scores better than the same thing found by the reviewer.
- **Plain language over ceremony. No emoji, no filler, no summary of the summary.**

## Why this exists

The grader reads the description before the diff and scores both against the same list of rules. A fixed format means every submission answers the same five questions in the same places. The Northwind lists make it speak the reviewer's language: standards by number, drift from the spec stated rather than discovered, what was left out said out loud. The description's own score is small; the point is that a reviewer who already knows where to look awards the rest more readily.
