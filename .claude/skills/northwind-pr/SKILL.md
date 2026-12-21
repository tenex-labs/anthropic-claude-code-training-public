---
name: northwind-pr
description: Write the pull request description for the work in the current branch, in Northwind's required format. Use when the user asks to write or draft a PR description, or invokes /northwind-pr.
---

# /northwind-pr

Write the pull request description for this branch in the team's required format.

## What to do

### 1. Read the evidence. Do not guess at any of it.

- `git diff main...HEAD --stat` — the scope of the change
- `git diff main...HEAD` — the full diff
- `git log main..HEAD --oneline` — the commit sequence
- The ticket in `docs/tickets/` — find it by the ticket ID in the branch name

Read all three before writing a word. The description must reflect what actually happened, not what was intended.

### 2. Write the title

```
<TICKET-ID>: <what it does>
```

Take the ticket ID from the branch name (`NWP-201-issue-cards` → `NWP-201`). Write the summary in plain language: what the app can do now that it could not do before.

### 3. Fill in each section

**What changed**
One paragraph. What does this change let users do? Not a file list — the diff already is one. Write it so someone who has not read the ticket understands the before and after.

**How I verified it**
The commands you actually ran and what they printed. Paste the test summary line. Say what you clicked and what appeared. Be specific:

- Weak: "Tests pass."
- Strong: "`npm test` — 14 passing, including the Luhn check on generated card numbers."

If you clicked through the UI, describe the exact path and what you saw at each step.

**Acceptance criteria**
Copy the checkboxes from the ticket verbatim. Tick each one you met. For any that are partial, add a note directly under it explaining which half is done and which is not. Do not tick a criterion because you intended to meet it.

**Deliberately not done**
List anything that is in scope for the ticket but was left for a follow-up, plus any stretch goals you skipped. One bullet per item, with a brief reason. An empty section is fine if everything is complete — but write the heading so the reviewer knows you thought about it.

### 4. Offer to open the PR

Print the finished description, then offer to run:

```bash
gh pr create --title "<TICKET-ID>: <what it does>" --body-file <file>
```

Ask before running it. Opening a pull request is the user's call.

## Rules

- **Never claim a verification step that was not run.** If you did not run `npm test`, do not write that you ran it. This is the fastest way to lose a reviewer's trust, and the grader checks it.
- **Tick acceptance criteria honestly.** An unmet criterion noted as partial scores better than one checked off and later found incomplete.
- **What changed is not a file list.** Name the capability, not the files.
- **Deliberately not done is not an apology.** State the scope boundary plainly. The reviewer needs to know what to look for and what not to expect.
- **No emoji, no filler, no summary of the summary.**
