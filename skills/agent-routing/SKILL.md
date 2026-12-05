---
name: agent-routing
description: Use when choosing a model or CLI agent, delegating to a worker or sub-agent, assigning a code reviewer, or handing off work between harnesses (T3 Code, Herdr) or after a quota limit.
---

# Agent Routing

Global rules (banned models, escalation, max delegation depth) live in `~/.agents/AGENTS.md`. This skill adds the rest. Use medium effort unless a row says otherwise.

## Model Matrix
| Task | First choice | Alternate |
| :--- | :--- | :--- |
| Orchestration, task breakdown | Codex `gpt-6.2-sol` | Antigravity `gemini-4-neon` |
| Repo discovery, logs, large context | Antigravity `gemini-4-hydrogen` (medium-high) | Antigravity `gemini-4-neon` |
| Features, backend logic | Codex `gpt-6.2-sol` | Claude Code `claude-sonnet-5-5` |
| UI, frontend, visual checks | Cursor `composer-2.5` / `grok-4.7` | Antigravity `gemini-4-neon` |
| Single-file edits, docs, boilerplate, test scaffolds | Muse `muse-spark` | Grok Build `grok-4.7-fast` |
| Code review | Antigravity `gemini-4-hydrogen` (high) | Codex `gpt-6.2-sol` |

## Review Rules
- The reviewer must be a different model family than the author (Claude, GPT, Gemini, Grok, Muse).
- Review is read-only and covers only `git diff origin/main...HEAD` plus the acceptance criteria. Never pass along the author's reasoning.
- One reviewer by default. Add a second from a third family for auth, payments, concurrency, or destructive migrations.

## Delegation
- Delegate only when parallel worktrees or a cross-model review add clear value.
- Give each worker its own worktree. Pass explicit file paths, never "explore the repo".
- Keep briefs under 300 words.
- T3 Code: `delegate_task`.
- Herdr: one worker per pane (`hc run` or a `herdr` pane). Label it (`herdr agent rename <pane> <role>`). Avoid interactive prompts that leave a pane `blocked`.

## Orchestrator Mode
- Orchestrator: Antigravity `gemini-4-neon` (medium). Use only for tasks that split into 3+ independent parts.
- Workers: `gemini-4-hydrogen` (medium), one per part, each in its own worktree with a Handoff Contract.
- The orchestrator plans, delegates, and merges results. It does not write code itself.
- Review stays cross-family. A Gemini-built change gets a GPT or Claude reviewer.

## Handoff Contract
Required when spawning a worker, launching a Herdr pane, or switching harnesses mid-task (e.g. after a quota limit). If you write it to a file, keep it out of tracked repo files.

Goal: <one-sentence definition of done>
Ticket: <ID or link>. Read the full ticket (via MCP or `gh`) before starting. If the worker cannot reach the tracker, paste the ticket body here instead.
Context: <only what is NOT in the ticket: decisions made since it was written, pitfalls found so far. Max 5 bullets, or "None".>
Current State: <harness switches only: done, in progress, exact next step.>
Files to Touch: <explicit path allowlist>
Out of Scope: <paths/systems not to modify>
Verification: <exact build/lint/test commands that must pass>
Stop Rule: Stop and report if blocked after 2 failed attempts or if scope must go beyond Files to Touch.

Never give reviewers the Context or Current State fields. Reviewers get only the diff and the acceptance criteria.
