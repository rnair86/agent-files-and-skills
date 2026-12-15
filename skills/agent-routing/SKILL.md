---
name: agent-routing
description: Use when choosing a model or CLI agent, delegating to a worker or sub-agent, assigning a code reviewer, or handing off work between harnesses (T3 Code, Herdr) or after a quota limit.
---

# Agent Routing

Global rules (banned models, escalation, max delegation depth) live in `~/.agents/AGENTS.md`. This skill adds the rest.

## Picking the Model
This skill names agents, never models. Take the model and effort from the "Agent - Model Preferences" table in `~/.agents/AGENTS.local.md`. If an effort is given below or by the user, it overrides the table's effort; otherwise use the table's. Agent families: Claude Code = Claude, Codex = GPT, Antigravity = Gemini, Cursor Agent = Grok, Muse Code = Muse.

If a first-choice agent is out of quota or not installed, use the alternate. If neither is available, stop and ask the user.

## Agent Matrix
| Task | First choice | Alternate |
| :--- | :--- | :--- |
| Orchestration, task breakdown | Codex | Antigravity |
| Repo discovery, logs, large context | Antigravity (medium-high effort) | Antigravity |
| Features, backend logic | Codex | Claude Code |
| UI, frontend, visual checks | Cursor Agent | Antigravity |
| Single-file edits, docs, boilerplate, test scaffolds | Muse Code | Cursor Agent |
| Code review | Codex (high effort) | Antigravity (high effort) |

## Review Rules
- Run reviews with the `review-diff` skill. It sets the level (Low/Medium/High), the axes, and one reviewer per axis.
- Every reviewer must be a different model family than the author (Claude, GPT, Gemini, Grok, Muse). At High, use at least two families across the reviewers.
- Review is read-only and covers only the pinned diff plus the acceptance criteria. Never pass along the author's reasoning. The only write allowed is the mutation check in a separate review worktree.
- The worker fixing findings loads `act-on-review` first.

## Delegation
- Delegate only when parallel worktrees or a cross-model review add clear value.
- Give each worker its own worktree. Pass explicit file paths, never "explore the repo".
- Keep briefs under 300 words, excluding Ticket Body.
- If you know the worker's harness lacks the tracker MCP (check with e.g. `claude mcp list`), fill Ticket Body up front.
- T3 Code: `delegate_task`. It rejects URLs, so pass ticket IDs, not links.
- Herdr: one worker per pane (`hc run` or a `herdr` pane). Label it (`herdr agent rename <pane> <role>`). Avoid interactive prompts that leave a pane `blocked`.

## Orchestrator Mode
- Orchestrator: Antigravity (medium effort). Use only for tasks that split into 3+ independent parts.
- Workers: Antigravity (medium effort), one per part, each in its own worktree with a Handoff Contract.
- The orchestrator plans, delegates, and merges results. It does not write code itself.
- Review stays cross-family. Workers stop before review. The orchestrator runs `review-diff` on each worker's branch, because workers may not start reviewers. An Antigravity-built change gets a Codex or Claude Code reviewer.

## Handoff Contract
Required when spawning a worker, launching a Herdr pane, or switching harnesses mid-task (e.g. after a quota limit). Keep each field on its own labeled line. If you write it to a file, keep it out of tracked repo files.

```
Goal: <one-sentence definition of done>
Ticket: <ID only, e.g. DPP-6>. First action: fetch the issue and its comments. Jira: Jira MCP (getJiraIssue, listJiraIssueComments). GitHub: GitHub MCP (issue read + comments) first, `gh issue view <n> --comments` only if the MCP is unavailable. Local docs are not a substitute.
Ticket Body: <full ticket text + comments, pasted only if the orchestrator knows the worker lacks tracker access; otherwise "N/A">
Tracker Failure: If the fetch fails and Ticket Body is "N/A", stop before any other work and return "BLOCKED: tracker unreachable" with the exact error.
Context: <only what is NOT in the ticket: decisions made since, pitfalls found. Max 5 bullets, or "None">
Current State: <harness switches only: done, in progress, exact next step; otherwise "Fresh start">
Base: <branch and SHA to start from>
Files to Touch: <explicit path allowlist>
Out of Scope: <paths/systems not to modify>
Dependencies: No new dependencies. Stop and report if one is required.
Verification: <exact build/lint/test commands that must pass>
Skills: Allowed, except work-issue, write-ticket, and agent-routing.
Stop Rule: Stop and report if blocked after 2 failed attempts or if scope must go beyond Files to Touch.
Return: branch, commit SHA, worktree path, session ID, command results, residual gaps.
```

## Follow-up Handoff
Use for review fixes, CI failures, and other follow-ups on a ticket already implemented by a worker.
- Route the follow-up to the original worker by resuming its session. Record the session ID in the worker's Return. Always resume by ID, never "latest", since parallel workers share a directory history.

| Agent | Resume by ID (headless) | Interactive | Get the ID |
| :--- | :--- | :--- | :--- |
| T3 Code | Same delegated thread | Same thread | Thread link |
| Herdr | Same pane | Same pane | Pane label |
| Claude Code | `claude -p "<msg>" --resume <id>` | `claude --resume <id>` | `--output-format json` → `session_id` |
| Codex | `codex exec resume <id> "<msg>"` | `codex resume <id>` | `codex resume` picker |
| Antigravity | `agy -p "<msg>" --conversation <id>` | `/resume` | `--output-format json` → `conversation_id` |
| Grok Build | `grok -p "<msg>" -r <id>` | `grok --resume <id>` | `--output-format json` → `sessionId` |
| Cursor | `agent -p "<msg>" --resume <id>` | `agent --resume <id>` | `agent ls` |
| OpenCode | `opencode run -s <id> "<msg>"` | `opencode -s <id>` | `opencode session list` |
| Muse Code | `muse exec --session-id <id> "<msg>"` (unverified) | `muse resume <id>` | `muse resume` picker |

- Start a fresh worker only if the original session is gone, out of quota, or its context is near full. Then send the full Handoff Contract with Current State filled.
- Never route a fix back to the reviewer. Author fixes, reviewer re-reviews.
- Send only the delta, not the contract again:

```
Follow-up: <ticket ID> on branch <branch> @ <SHA>
Findings: <numbered list, each with file:line, the issue, and the required change; copied verbatim from the review>
Accepted: <finding numbers to fix>
Rejected: <finding numbers + one-line reason, or "None">
Verification: <same commands as the original contract, unless changed>
Return: new SHA, which findings were fixed, command results.
```
- Scope, Files to Touch, Skills, and Stop Rule from the original contract still apply. A finding that needs files outside Files to Touch triggers the Stop Rule.
- After fixes, re-review only the new commits (`git diff <old-SHA>..HEAD`) with the same reviewer. Max 2 fix rounds, then stop and ask the user.

## Contract Rules
- Never offer a local doc as an alternative to the tracker.
- On "BLOCKED: tracker unreachable", fetch the full ticket and comments yourself and re-send the same contract with Ticket Body filled. If you cannot reach the tracker either, stop and ask the user.
- No conditional scope ("if needed", "if X suffices"). State the rule and its stop condition.
- Never give reviewers the Context or Current State fields. Reviewers get only what `review-diff` puts in their briefs.
