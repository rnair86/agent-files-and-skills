---
name: work-issue
description: Use when asked to work on, implement, or fix a Jira ticket or GitHub issue, from start through PR and post-merge cleanup.
---

# Work an Issue

Prefer the Jira/GitHub MCP tools when available. Otherwise use `gh` or `git`.

## 1. Start
1. Move the issue to `In Progress`.
2. Read the full description, acceptance criteria, and comments.
3. Record `<id>` (e.g. `42`, `PROJ-123`) and `<type>` (`feat|fix|refactor|chore|docs|test`).
4. If requirements or edge cases are ambiguous, ask the user before coding.

## 2. Worktree
Confirm `.worktrees/` is in `.gitignore`, then run:
```
git fetch origin
git worktree add -b <type>/<id>-<slug> .worktrees/<id>-<slug> origin/main
cd .worktrees/<id>-<slug>
```
- `<slug>`: lowercase kebab-case, 2-5 words. Keep Jira prefixes uppercase (`feat/PROJ-123-add-token-refresh`).
- Copy `.env` from the primary checkout, then install from the lockfile.

## 3. Plan
Plan before writing code, and keep the context lean.
- Re-read the ticket's description, acceptance criteria, and comments from step 1. The plan must cover every acceptance criterion.
- Bug fix: reproduce the bug first, in the worktree, and confirm it fails the way the ticket describes. Prefer a failing automated test. Keep the failing output, it becomes the "before" proof for step 5. If you cannot reproduce it, stop and ask the user before planning a fix.
- Read only the code the change touches. Search first (grep, glob, symbol lookup) to find the entry point, the code it calls, and the existing tests nearby, then read just those files or line ranges. Do not read whole directories or unrelated modules.
- Follow one path at a time (entry point, then callees, then callers that could break). Stop reading once you can name the files to change and the tests to write.
- If the area is large or unfamiliar, hand the exploration to a read-only worker and take back a short digest (file paths, key functions, conventions), not the raw files.
- Write the plan as a short checklist in a plan file:
  - Files to change and what changes in each.
  - Tests to write or update: for each, the behavior it proves and its level (unit or integration). Include the failure and edge cases from the acceptance criteria.
  - Which proof you will collect in step 5.
  - Risks or open questions.
- If the plan needs an architectural or breaking change, state the trade-offs and wait for approval before coding.

## 4. Implement
- Change only what the issue asks for. No unrelated refactors.
- Loop: implement, then test, then validate, then move to the next increment.
- Add or update tests for the new behavior.
- Before committing, the full test suite, lint, and build must pass.
- Check off completed items in the plan file, if one exists.

## 5. Prove It Works
Unit and integration tests are not enough. Run the change for real and collect proof of work to attach to the PR and the ticket.
- Exercise the change the way a user or caller would. Cover the happy path and at least one failure or edge case from the acceptance criteria.

| Change type | Run it by | Save as proof |
|---|---|---|
| API or backend service | Starting it locally and calling the new or changed endpoint (curl, httpie, or a client script) | Request, response, relevant server logs |
| Frontend or UI | Running the app and driving it in a real browser with whatever browser automation tool your harness provides | Screenshots of each changed state, including error and empty states |
| CLI, job, or script | Running it with real input | The command and its output |
| Config, infra, migration | Checking the observable result | A log line, query output, or status check |

- Save artifacts under `.worktrees/<id>-<slug>/proof/` (or the scratchpad if the repo should stay clean), with names that say what they show (`login-error-state.png`, `post-users-201.log`). Do not commit them unless the project already tracks such files.
- Redact tokens, passwords, cookies, and personal data from logs and screenshots before attaching.
- Attach the proof (the PR and the ticket both get it):
  - Jira: attach each file with the Jira MCP's attachment operation if it has one (some embed images inline in a comment), otherwise the Jira REST attachments endpoint.
  - GitHub PR or issue: the GitHub MCP and API cannot upload images and its file tools handle text only. Push the files with local `git` to a `proof/<id>` branch (from a temporary checkout, not the feature branch), then link or embed them in the PR comment (`![desc](https://github.com/<owner>/<repo>/blob/proof/<id>/<file>?raw=true)`). Post the comment with the MCP or `gh`.
  - Logs: paste only the relevant lines (the request, the response, the log lines for that call) in the PR inside a collapsed `<details>` block. Keep the full redacted log as a `.log` file and attach or link it as above, so the excerpt can be checked against it.
- Build an evidence table with one row per acceptance criterion: the criterion, the proof (file or link), and `pass`, `fail`, or `not run` with the reason. Put it in the PR's Testing & Verification section and in the ticket comment. A criterion with no proof must say why.
- If something cannot be run locally (missing credentials, external dependency), say so in the PR and state what was verified instead. Never claim proof you did not collect.
- If the run shows a bug, fix it and re-run before moving on.

## 6. Review
- Run one read-only review on `git diff origin/main...HEAD` plus the acceptance criteria, using the Reviewer rule below. Do not pass along your reasoning.
- Reviewer: use the code review row in `agent-routing`. It must be a different model family than the author (Claude, GPT, Gemini, Grok, Muse).
- Add a second reviewer from another family if the change touches auth, payments, concurrency, or destructive migrations.
- Fix valid findings. If a fix changes code behind any proof from step 5, re-run that proof, replace the stale files, and update the matching rows in the evidence table. Proof must describe the code that gets merged.
- List any findings you reject, with the reason, in the PR.

## 7. Pull Request
- Do not open the PR until the evidence table from step 5 is complete: every acceptance criterion has proof, or a `not run` row with the reason.
- Push and open a PR against `main`.
- Title: GitHub `<type>: <summary> (#<id>)` | Jira `<type>(<PROJ-123>): <summary>`
- Body:
```
## Summary
Closes #<id> (or PROJ-123). What changed and why.

## Changes Made
## Key Issues Faced        (or "None")
## Changes to the Original Plan   (or "None")
## Testing & Verification  (commands + results, plus the evidence table and proof links from step 5)
## Review Notes            (risks, rejected findings, follow-ups, or "None")
```
- Never merge unless the user explicitly says to.

## 8. After Merge
1. From the primary checkout, run `git worktree remove .worktrees/<id>-<slug>`. Removing the worktree you created in step 2 is pre-approved; do not ask first. Never remove any other worktree or delete other files without asking.
2. Move the issue to `Done` and post a retrospective comment that covers what was done, changes from the plan, issues faced and fixes, how it was verified (with screenshots if relevant), and any other notes. Include the evidence table and the full redacted `.log` files: attach them to a Jira ticket, or link them from the `proof/<id>` branch in a GitHub issue comment before closing it.
