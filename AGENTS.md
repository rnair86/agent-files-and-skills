# Agent Skills repo

Master copy of the user's agent setup. These rules apply only when working on this repo. The global rules live in `AgentFiles/AGENTS.md`, which is symlinked to `~/.agents/AGENTS.md` and already loaded for you.

## Layout
- `AgentFiles/AGENTS.md`: the global rules. Edit this file directly rather than the `~/.agents` symlink.
- `skills/<name>/SKILL.md`: one folder per skill, linked into each agent's skills folder.
- `.agents/skills/review-skill/`: repo-local skill; run it after creating or editing a skill.
- `hooks/`: the destructive-command guard. `guard.mjs` is the single source of truth for all rules.
- `scripts/`: the installers and uninstaller (`install.ps1`, `install-wsl.sh`, `uninstall.mjs`).
- `setup/wire-hooks.mjs`: wires the guard into each agent's config.
- `AGENTS.local.template.md` and `private/` are untracked. Never commit them.

## Rules
- After changing `hooks/`, run `node hooks/guard.test.mjs` (all cases must pass; new or changed guard rules need block and allow cases in the same change).
- After changing `scripts/uninstall.mjs`, run `node scripts/uninstall.test.mjs`. After changing `skills/review-diff/scripts/floor-guard.mjs`, run `node skills/review-diff/scripts/floor-guard.test.mjs`.
- `hooks/` and `scripts/` have no dependencies and use Node.js only.
- Skills name agents and roles, never model names. Models and effort come from the "Agent - Model Preferences" table in `~/.agents/AGENTS.local.md`.
- Every skill needs `name` and `description` frontmatter. The description says when to use the skill.
- Keep the README in step with any change to the layout, install steps, or guard rules.

## Installing
- Edits to skills, `AgentFiles/AGENTS.md`, and `guard.mjs` apply on the next agent session with no re-run.
- Re-run `scripts/install.ps1` (or `scripts/install-wsl.sh`) after adding a skill, or after editing `hooks/codex-guard.rules` or `hooks/opencode-plugin.js`, because those two are copied.
- The installer changes links and config in the user's home folder. Preview with `pwsh -File scripts/install.ps1 -WhatIf` first, and ask before running it for real.


