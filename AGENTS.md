# Agent Skills repo

Master copy of the user's agent setup. These rules apply only when working on this repo. The global rules live in `AgentFiles/AGENTS.md`, which is symlinked to `~/.agents/AGENTS.md` and already loaded for you.

## Layout
- `AgentFiles/AGENTS.md`: the global rules. Edit here, never through the `~/.agents` link.
- `skills/<name>/SKILL.md`: one folder per skill, linked into each agent's skills folder.
- `hooks/`: the destructive-command guard. `guard.mjs` is the single source of truth for all rules.
- `scripts/`: the installers. `setup/wire-hooks.mjs` wires the guard into each agent's config.
- `AGENTS.local.template.md` and `private/` are untracked. Never commit them.

## Rules
- After any change to `hooks/`, run `node hooks/guard.test.mjs`. All cases must pass. A new or changed guard rule needs block and allow cases in the same change.
- `hooks/` has no dependencies and uses Node.js only. Ask before adding one.
- Skills name agents and roles, never model names. Models and effort come from the "Agent - Model Preferences" table in `~/.agents/AGENTS.local.md`.
- Every skill needs `name` and `description` frontmatter. The description says when to use the skill.
- Keep the README in step with any change to the layout, install steps, or guard rules.

## Installing
- Edits to skills, `AgentFiles/AGENTS.md`, and `guard.mjs` apply on the next agent session with no re-run.
- Re-run `scripts/install.ps1` (or `scripts/install-wsl.sh`) after adding a skill, or after editing `hooks/codex-guard.rules` or `hooks/opencode-plugin.js`, because those two are copied.
- The installer changes links and config in the user's home folder. Preview with `pwsh -File scripts/install.ps1 -WhatIf` first, and ask before running it for real.


