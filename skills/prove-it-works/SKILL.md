---
name: prove-it-works
description: Use when a change is implemented and needs proof of work beyond unit and integration tests: run it for real, collect logs and screenshots, build an evidence table, and attach it to the PR and ticket.
---

# Prove It Works

Unit and integration tests are not enough. Run the change for real and collect proof of work to attach to the PR and the ticket. `<id>` below is the ticket or issue id, or the branch name if there is none.

- Exercise the change the way a user or caller would. Cover the happy path and at least one failure or edge case from the acceptance criteria.

| Change type | Run it by | Save as proof |
|---|---|---|
| API or backend service | Starting it locally and calling the new or changed endpoint (curl, httpie, or a client script) | Request, response, relevant server logs |
| Frontend or UI | Running the app and driving it in a real browser with whatever browser automation tool your harness provides | Screenshots of each changed state, including error and empty states |
| CLI, job, or script | Running it with real input | The command and its output |
| Config, infra, migration | Checking the observable result | A log line, query output, or status check |

- Bug fix: also keep the failing output from before the fix, so the proof shows before and after.
- Save artifacts under a `proof/` folder in the worktree (or the scratchpad if the repo should stay clean), with names that say what they show (`login-error-state.png`, `post-users-201.log`). Do not commit them unless the project already tracks such files.
- Redact tokens, passwords, cookies, and personal data from logs and screenshots before attaching.
- Attach the proof (the PR and the ticket both get it):
  - Jira: attach each file with the Jira MCP's attachment operation if it has one (some embed images inline in a comment), otherwise the Jira REST attachments endpoint.
  - GitHub PR or issue: the GitHub MCP and API cannot upload images and its file tools handle text only. Push the files with local `git` to a `proof/<id>` branch (from a temporary checkout, not the feature branch), then link or embed them in the PR comment (`![desc](https://github.com/<owner>/<repo>/blob/proof/<id>/<file>?raw=true)`). Post the comment with the MCP or `gh`.
  - Logs: paste only the relevant lines (the request, the response, the log lines for that call) in the PR inside a collapsed `<details>` block. Keep the full redacted log as a `.log` file and attach or link it as above, so the excerpt can be checked against it.
- Build an evidence table with one row per acceptance criterion: the criterion, the proof (file or link), and `pass`, `fail`, or `not run` with the reason. Put it in the PR's Testing & Verification section and in the ticket comment. A criterion with no proof must say why.
- If something cannot be run locally (missing credentials, external dependency), say so in the PR and state what was verified instead. Never claim proof you did not collect.
- If the run shows a bug, fix it and re-run before moving on.
- Proof must describe the code that gets merged. If later changes touch code behind any proof, re-run it, replace the stale files, and update the matching evidence rows.
