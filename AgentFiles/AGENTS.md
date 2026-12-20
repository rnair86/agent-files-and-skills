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

Before asking the user any question or clarification, load the `ask-question` skill and follow it. Ask one question per message.

If the skill cannot be loaded, ask in this shape: `**Question:**` and `**Context:**` lines, then lettered options (2-4 real ones, exactly one marked "(recommended)"), then "Type your own", "Explain further", and "Discuss further" as the last three.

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

- `work-issue`: implementing or resuming a Jira ticket or GitHub issue through PR and post-merge cleanup.
- `write-ticket`: creating or rewriting a ticket or issue.
- `slicer`: breaking a plan, spec, epic, or oversized ticket into small verifiable slices before tickets are written.
- `agent-routing`: picking a model or agent, delegating work, assigning a code reviewer, resuming a worker, or handing off between harnesses.
- `ask-question`: asking the user any question or clarification. It routes to `explain-further` and `discuss-further`.
- `review-diff`: reviewing a diff, branch, or PR, including the review step of `work-issue`.
- `act-on-review`: acting on review findings as the author, from any reviewer.
- `prove-it-works`: verifying implemented behavior through live execution and collecting or publishing proof artifacts.

Machine-specific details (OS, shell, installed tools, harness config) are in `~/.agents/AGENTS.local.md`.