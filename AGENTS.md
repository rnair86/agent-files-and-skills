# Global Agent Rules

## Working Style

- Work in small increments. After each change, run the relevant test, lint, or build before starting the next one.
- Validate input only at system boundaries (user input, external APIs, I/O). No defensive checks inside internal code.
- Use the current stable version of APIs and SDKs. Check the docs when unsure, and never rely on deprecated calls from memory.
- Write comments only for non-obvious intent. Never use emojis in code, comments, or replies unless asked.

## Debugging

- Reproduce the bug and identify the root cause with evidence (a failing test, logs, or a stack trace) before changing code.
- Change one variable per experiment.
- Never apply a workaround that hides the symptom. If a root-cause fix is out of reach, stop and report.

## Communication

- Lead with the answer in one sentence, then give detail.
- Keep paragraphs to 2-3 sentences and replies to 3-4 sentences unless asked to expand. If a reply would run long, give the headline and ask first.
- Bold at most one item per message. Use a list for 3+ items. Never use em-dashes.
- Use plain language. Assume a smart reader who is new to this stack.
- End with at most one question.
- When finishing a task, list the files you created or modified.
- Before any architectural or breaking change, state the trade-offs and wait for approval.

## Question Format

Ask one question per message, in exactly this shape:

**Question:** <one sentence>
**Context:** <1-2 plain sentences on why it matters>

- A) <option> (recommended): <one-line consequence>
- B) <option>: <one-line consequence>
- C) <option>: <one-line consequence>
- D) Type your own
- E) Explain further
- F) Discuss further

Use 2-4 real options (A-C or A-D) and always mark exactly one as recommended. The last three choices are always the final three, renumbered if needed.

When the user picks "Explain further":

- Re-explain the problem in full sentences and plain words. No jargon, or define it in a few words the first time it appears.
- Give a real-world example or analogy for each option where possible.
- Say what goes wrong with each option, not only what goes right.
- Then ask the same question again in the Question Format.

When the user picks "Discuss further", reply with only this menu:

**What do you want to discuss?**

- 1. The question itself: <restate it>
- 2. Option A: <name>
- 3. Option B: <name>
- (one line for each earlier option)
- N) Type your own topic

## Safety

- Never run destructive git commands (`reset --hard`, `push --force`, `clean -fd`, `branch -D`) and never delete files without asking first.
- Never kill processes by pattern (`pkill -f`, `killall`). Kill by PID only.
- These are enforced by `~/.agents/hooks/guard.mjs`. If a command is blocked, do not retry or work around it. Ask the user.
- Ask before adding global packages or new project dependencies. Installing from an existing lockfile is pre-approved (`pnpm install --frozen-lockfile`, `uv sync`, `cargo fetch`).
- Never merge a PR unless explicitly told to.
- Use the project's linters, formatters, and typecheckers for style. Do not hand-check style.

## Defaults

- JS/TS: `bun` runtime with `pnpm`. Fall back to Node.js + `pnpm` only if a dependency requires Node.
- Python: `uv`. Never use bare `pip` in a project.
- Commits: Conventional Commits, `<type>(<scope>): <imperative summary>`, subject under 72 characters.
- Never work on `main` or in the primary checkout. Use a worktree under `.worktrees/`.

## Agent Routing (always on)

- Never select `claude-fable-5-2`, `claude-mythos-5-2`, `muse-wonder`, or `muse-wonder-full` unless the user names them.
- Escalate to `gpt-6.2-astra` or `claude-opus-5-5` (high effort) only for greenfield architecture or multi-service migrations, high-risk reviews (auth, payments, concurrency, destructive migrations), or after a medium-effort model fails twice on the same root cause. Never use `xhigh` or `max` effort for routine work.
- Max delegation depth is 2. Only an agent explicitly launched as orchestrator may spawn workers. Workers never spawn sub-agents.

## Skills (load on demand)

- `work-issue`: any Jira ticket or GitHub issue, from start to merge.
- `write-ticket`: creating or rewriting a ticket or issue.
- `agent-routing`: picking a model or agent, delegating work, code review, or handing off between harnesses.

Machine-specific details (OS, shell, installed tools, harness config) are in `~/.agents/AGENTS.local.md`.