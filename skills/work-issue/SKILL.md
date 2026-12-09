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

## 3. Implement
- Change only what the issue asks for. No unrelated refactors.
- Loop: implement, then test, then validate, then move to the next increment.
- Add or update tests for the new behavior.
- Before committing, the full test suite, lint, and build must pass.
- Check off completed items in the plan file, if one exists.

## 4. Review
- Run one read-only review on `git diff origin/main...HEAD` plus the acceptance criteria, using the Reviewer rule below. Do not pass along your reasoning.
- Reviewer: a different model family than the author (Claude, GPT, Gemini, Grok, Muse). Default: `gemini-4-hydrogen` (high), or `gpt-6.2-sol` if the author is Gemini.
- Add a second reviewer from another family if the change touches auth, payments, concurrency, or destructive migrations.
- Fix valid findings. List any findings you reject, with the reason, in the PR.

## 5. Pull Request
- Push and open a PR against `main`.
- Title: GitHub `<type>: <summary> (#<id>)` | Jira `<type>(<PROJ-123>): <summary>`
- Body:
```
## Summary
Closes #<id> (or PROJ-123). What changed and why.

## Changes Made
## Key Issues Faced        (or "None")
## Changes to the Original Plan   (or "None")
## Testing & Verification  (commands + results)
## Review Notes            (risks, rejected findings, follow-ups, or "None")
```
- Never merge unless the user explicitly says to.

## 6. After Merge
1. From the primary checkout, run `git worktree remove .worktrees/<id>-<slug>`. Removing the worktree you created in step 2 is pre-approved; do not ask first. Never remove any other worktree or delete other files without asking.
2. Move the issue to `Done` and post a retrospective comment that covers what was done, changes from the plan, issues faced and fixes, how it was verified (with screenshots if relevant), and any other notes.
