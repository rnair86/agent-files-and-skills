---
name: prove-it-works
description: >-
  Use when asked to verify implemented behavior through
  real execution, demonstrate that a change works, collect
  screenshots or logs as evidence, or refresh proof after
  code changes. Also use during work-issue verification.
---

# Prove It Works

Default to local collection. Publish only when the calling workflow reaches its publication stage or the user explicitly requests it. `<id>` is the ticket or issue ID, or the branch name if there is none.

## Evidence Handling Rules

### Protect Evidence

- Prefer synthetic test data and test accounts. Capture only what demonstrates the behavior.
- Before saving artifacts, remove credentials, tokens, cookies, connection strings, and personal information. Preserve enough context to reproduce and verify the result.
- Inspect every artifact before publication, including screenshots, logs, and evidence table entries.
- If an artifact cannot be safely sanitized, withhold it and record why. Provide alternative evidence when available.

### Store Evidence

- Save artifacts under `proof/<id>/` in the agent's scratchpad outside the feature worktree. Name files by behavior and outcome, such as `login-error-state.png` or `post-users-201.log`.
- Record artifact paths in the local evidence table. Keep the files available through publication. Never include them in feature commits.

## 1. Define Verification Scope

For each scenario, use the first available source of expected behavior:

1. Explicit user requirements.
2. Ticket acceptance criteria.
3. Approved specifications or documented behavior.
4. Observable expectations inferred from the requested change.

Label inferred expectations in the report and state their assumptions. Never rely solely on the implementation to define the expected result.

If sources conflict or the expected behavior remains ambiguous, ask the user before running the affected scenarios. Mark them `not run` with the unresolved question until clarified. Continue verifying independent scenarios.

## 2. Exercise the Change

- Exercise the change the way a user or caller would.
- Verify every acceptance criterion. Test each independently observable behavior separately.
- Cover applicable happy paths, failure paths, and edge cases, including relevant failures and edge cases when the criteria describe only success.

| Change type | Run it by | Save as proof |
|---|---|---|
| API or backend service | Starting it locally and calling the new or changed endpoint (curl, httpie, or a client script) | Request, response, relevant server logs |
| Frontend or UI | Running the app and driving it in a real browser with whatever browser automation tool your harness provides | Screenshots of each changed state, including error and empty states |
| CLI, job, or script | Running it with real input | The command and its output |
| Config, infra, migration | Checking the observable result | A log line, query output, or status check |

## 3. Collect Evidence

- Bug fix: also keep the failing output from before the fix, so the proof shows before and after.
- Build the Evidence Table below for every acceptance criterion.
- If something cannot be run locally (missing credentials, external dependency), say so in the table and state what was verified instead. Never claim proof you did not collect.

### Verification Context

Save one record per run alongside the evidence table. Use the UTC timestamp to associate each run with its scenarios and artifacts.

- Revision: record the Git commit SHA and whether uncommitted changes were present. For uncommitted work, record content hashes of relevant changed and untracked files and note deletions. A SHA alone cannot identify those changes.
- Environment: record local, test, or staging and relevant non-sensitive configuration.
- Execution: list the commands or user actions performed, omitting secrets.
- Artifacts: record the evidence directory and files produced by this run.

On resume, compare the current code and environment with each applicable run. Rerun scenarios affected by changes or whose evidence cannot be confirmed as current. For partial reruns, retain the original run references for unaffected scenarios.

### Evidence Table

Use one row per scenario, including scenarios you could not run.

| Criterion | Scenario | Expected | Observed | Evidence | Status |
|---|---|---|---|---|---|
| AC1 | Valid login | Dashboard opens | Dashboard opened | login-success.png | pass |
| AC2 | Invalid password | Error displayed | Dashboard opened | login-error.png | fail |
| AC3 | Password reset | Email arrives | SMTP unavailable | Missing credentials | not run |

- Expected: the observable result defined by the requirement.
- Observed: what actually happened during execution.
- Evidence: local artifact path or published link. Explain any missing evidence.
- Status: `pass`, `fail`, or `not run`. Give the specific reason for each unexecuted scenario.

## 4. Evaluate Results

### Verification Verdict

Calculate the verdict after each run and whenever evidence changes. Use the first matching row.

| Condition | Verdict |
|---|---|
| Any scenario failed, even if other scenarios were blocked | Failed |
| The table is empty, a required scenario is missing or unrun, or evidence is missing | Incomplete |
| Every required scenario passed with evidence | Verified |

Report counts and explain any gaps. Example:

```
Verification: Incomplete
Passed: 8 | Failed: 0 | Not run: 2
Both password reset scenarios require missing SMTP credentials.
```

### Handling Failures

- Investigate each failure to determine whether the current change caused it.
- For verification-only requests, report reproduction steps and evidence. Leave code unchanged unless the user authorizes a fix.
- When implementation is authorized, fix failures caused by the change within the approved scope and rerun affected scenarios.
- Report unrelated defects separately without expanding the task.
- If the cause remains uncertain, preserve the evidence and report the uncertainty.

Return the verification verdict, scenario counts, evidence table, and local artifact paths without uploading or posting anything.

## 5. Publish Evidence

Before publishing, read [publishing.md](references/publishing.md). Follow the instructions for the target provider and any applicable log guidance.

- For a PR, include the evidence table and links in Testing & Verification.
- For a ticket, include the evidence table and supporting artifacts in the retrospective.

Reuse existing links when published artifacts are current.

## 6. Refresh Evidence

When subsequent changes affect verified behavior:

1. Identify affected scenarios.
2. Rerun those scenarios.
3. Update artifacts and verification context.
4. Update the corresponding evidence rows.
5. Recalculate the verification verdict.
6. Refresh previously published evidence through step 5 only when authorized.

Preserve unaffected evidence and its original verification context.
