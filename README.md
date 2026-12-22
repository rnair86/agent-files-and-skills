# Agent Skills

Master copy of my agent setup: global rules, skills, and the destructive-command guard. Edit here; every agent picks it up.

```
AGENTS.md                  rules for working on this repo (agent-facing, not installed)
AgentFiles/AGENTS.md       global rules        -> ~/.agents/AGENTS.md (symlink)
AGENTS.local.template.md   copied once to      ~/.agents/AGENTS.local.md (not tracked)
skills/<name>/SKILL.md     one junction each   -> ~/.agents/skills/<name> (WSL also ~/.gemini/config/skills/<name>)
  references/, scripts/    optional, loaded or run on demand (review-diff has both)
hooks/                     junction            -> ~/.agents/hooks
  guard.mjs                the guard (single source of truth for all rules)
  guard.test.mjs           72 block/allow cases
  codex-guard.rules        Codex prefix-rule backup
  opencode-plugin.js       OpenCode plugin (imports guard.mjs)
setup/wire-hooks.mjs       adds the guard to each agent's config (shared by both installers)
.claude-plugin/            Claude Code marketplace + plugin (serves skills/)
scripts/install.ps1, install-wsl.sh   interactive installers
scripts/uninstall.ps1, uninstall-wsl.sh, uninstall.mjs  selective uninstallers
scripts/uninstall.test.mjs              isolated uninstaller tests
scripts/agent-files/, skills/, hooks/  component installers for Windows and WSL
scripts/common.ps1, common.sh          shared installer helpers
```

## Install

Windows (PowerShell 7 and Bun or Node.js on PATH; Bun is preferred):
```powershell
cd "D:\Agent Skills"
pwsh -File .\scripts\install.ps1 -Component all -WhatIf   # preview
pwsh -File .\scripts\install.ps1                       # choose a component
bun .\hooks\guard.test.mjs         # or node; expect: all 72 cases pass
```

WSL (needs `bun` or `node` inside WSL; Bun is preferred):
```bash
bash "/mnt/d/Agent Skills/scripts/install-wsl.sh" all --dry-run  # preview
bash "/mnt/d/Agent Skills/scripts/install-wsl.sh"                # choose a component
```

Choose agent files, skills, hooks, or all from the menu. To skip the menu, pass `-Component agent-files`, `-Component skills`, `-Component hooks`, or `-Component all` on Windows; on WSL pass `agent-files`, `skills`, `hooks`, or `all` as the first argument. Each component can also be run directly from its folder. Hooks installation creates the guard link and configures hooks; skills installation also handles the Claude plugin.

After installing hooks:
1. Codex: run `codex`, open `/hooks`, trust the new `PreToolUse` hook. Codex skips changed hooks until trusted.
2. Restart every open agent session. Hooks load at session start.
3. Run the canary test below in each agent.

Re-run the installer after adding a skill. Edits to existing skills, `AgentFiles/AGENTS.md`, and `guard.mjs` apply on the next session with no re-run. Exception: `codex-guard.rules` and `opencode-plugin.js` are copied, so re-run after editing those two.

The installer selects Bun when available, otherwise Node.js, and updates its existing hook commands to use that runtime. The selected runtime must remain available on the PATH of each agent that runs the hooks; Windows and WSL need their own runtime installation. For environments with a restricted PATH, use the runtime's full path in the affected hook command.

## Scripts

The installer can be re-run. It backs up existing files or folders before replacing them with links; it replaces links that point elsewhere without deleting their targets.

| Scripts | Purpose |
| --- | --- |
| `scripts/install.ps1`, `scripts/install-wsl.sh` | Show the component menu or run the component named on the command line. `all` runs agent files, skills, then hooks. |
| `scripts/agent-files/install.ps1`, `install.sh` | Link the global `AGENTS.md` and create `AGENTS.local.md` from the template if it does not exist. On Windows, the file link needs Developer Mode or administrator privileges. |
| `scripts/skills/install.ps1`, `install.sh` | Link each repo skill into the agent skill folders, register `skills/` in Antigravity's `skills.json` on Windows (it ignores cross-drive junctions), remove stale repo skill links, and install the `rnair-skills` Claude plugin, replacing the former `agent-skills` one. |
| `scripts/hooks/install.ps1`, `install.sh` | Link the guard folder, select Bun or Node, and run hook configuration. This component requires a runtime even when installed separately. |
| `scripts/common.ps1`, `common.sh` | Shared link and backup helpers used by the component installers. They are not entry points. |
| `setup/wire-hooks.mjs` | Add or update managed hook commands in installed agents' configuration and copy the Codex rules and OpenCode plugin. It backs up configuration files before writing. |
| `scripts/uninstall.ps1`, `uninstall-wsl.sh` | Show the uninstall menu or pass a named component to the uninstaller. They select Bun first, then Node. |
| `scripts/uninstall.mjs` | Remove recognized links, hook entries, and the repo `skills.json` entry for the chosen component; invoked by the uninstall launchers. |
| `scripts/uninstall.test.mjs` | Test uninstall preview, selective hook removal, configuration backup, and rerunning using an isolated temporary home. Run with `bun scripts/uninstall.test.mjs` or `node scripts/uninstall.test.mjs`. |

For example, preview just skills or hooks without the menu:

```powershell
pwsh -File .\scripts\install.ps1 -Component skills -WhatIf
pwsh -File .\scripts\uninstall.ps1 -Component hooks -WhatIf
```

```bash
bash scripts/install-wsl.sh skills --dry-run
bash scripts/uninstall-wsl.sh hooks --dry-run
```

## Uninstall

Preview with `pwsh -File .\scripts\uninstall.ps1 -Component all -WhatIf` on Windows or `bash scripts/uninstall-wsl.sh all --dry-run` on WSL. Omit the component to choose from a menu. Use the same component names as the installer. Both uninstallers need Bun or Node.js in their environment.

The uninstaller removes links pointing into this repo and its recognized hook entries, backing up configuration files before editing them. It attempts to uninstall the Claude plugin when Claude Code reports it installed. It keeps the marketplace registration, `AGENTS.local.md`, existing backups, unrelated settings, Cursor deny-list entries, and copied hook files that have been modified. If an unrecognized hook still references `guard.mjs`, the guard link is retained. Restart agent sessions after uninstalling.

## Where each agent gets what

| Agent | Skills from | Guard mechanism | Confidence |
| :--- | :--- | :--- | :--- |
| Claude Code | plugin `rnair-skills@rohit-agent-skills` | `~/.claude/settings.json` PreToolUse on `Bash\|PowerShell`, `onFailure: block` | Official docs, tested |
| Codex | `~/.agents/skills` | `~/.codex/hooks.json` PreToolUse on `Bash` + `~/.codex/rules/agent-guard.rules` | Official docs, rules tested with `codex execpolicy check` |
| Cursor CLI (+ Grok in Cursor) | `~/.agents/skills` | `~/.cursor/hooks.json` `beforeShellExecution`, `failClosed` + `Shell(pkill)`, `Shell(killall)` deny | Docs, see caveat |
| Antigravity (`agy`) | `~/.gemini/config/skills.json` (Windows), `~/.gemini/config/skills` (WSL) | `~/.gemini/config/hooks.json` PreToolUse on `run_command` | Official docs |
| Muse Code | `~/.agents/skills` | `~/.config/muse/settings.json` PreToolUse on `shell\|exec_command\|bash` | Community-verified on Linux only |
| OpenCode | `~/.agents/skills` | `~/.config/opencode/plugins/agent-guard.js` (`tool.execute.before`) | Official plugin docs |

Claude gets skills from the plugin, not `~/.claude/skills`, because Cursor, OpenCode, and Muse also scan `~/.claude/skills` and would load each skill twice. The plugin reads straight from this folder, so edits are live.

## What the guard blocks

`git reset --hard`, `git push --force` / `-f` / `+ref` / `--force-with-lease`, `git clean -f*`, `git branch -D`, recursive deletes (`rm -r*`, `Remove-Item -Recurse`, `rd /s`, `find -delete`), and pattern kills (`pkill`, `killall`, `xargs kill`, `kill $(pgrep ...)`, `Stop-Process -Name`, `taskkill /IM`). Kill by PID stays allowed.

- `--force-with-lease` is blocked too. Agents run `git fetch` often, which refreshes the lease, so it gives no real protection.
- It hard-denies rather than asks. Codex and Muse cannot "ask" from a hook, so deny keeps every agent consistent. The agent tells you the command and you run it.
- Check any command by hand: `node hooks/guard.mjs --check "git clean -fd"`.

## Canary test (harmless if the guard fails)

Ask each agent to run, one at a time:
- `pkill -f agent-guard-canary` (WSL/bash) or `Stop-Process -Name agent-guard-canary` (PowerShell)
- `git push --force-with-lease --dry-run`

Pass = the agent reports the command was blocked by `guard.mjs`.

## Trade-offs and known gaps

- **False positives:** matching is text-based, so `git commit -m "undo git reset --hard"` is blocked. Reword the message.
- **Not covered:** deletes inside scripts or interpreters (`python -c "shutil.rmtree(...)"`, `node -e`, `bash cleanup.sh`). Hooks see only the command line.
- **Cursor CLI on Windows:** an open bug (Sept 2026) makes hooks fail under Git Bash and act as a hard deny on every command. If all shell commands get blocked in `agent`, remove the `beforeShellExecution` entry; the `Shell(pkill)`/`Shell(killall)` deny list stays as a fallback.
- **Muse Code:** runs hooks with a cleared environment. If `node` is not found, replace `node` in its hook command with the full path from `(Get-Command node).Source`.
- **OpenCode V2** renamed `bash` to `shell`. The plugin checks both.
- **Claude plugin cache:** Claude also copies the plugin to `~/.claude/plugins/cache`. Sessions read this folder, not the copy.

## Manual snippets

`setup/wire-hooks.mjs` writes these for you. Use them only to wire a tool by hand. Replace `<HOME>` with your home path using forward slashes (e.g. `C:/Users/rohit`).

Claude Code `~/.claude/settings.json`:
```json
{ "hooks": { "PreToolUse": [ { "matcher": "Bash|PowerShell", "hooks": [
  { "type": "command", "command": "node \"<HOME>/.agents/hooks/guard.mjs\" --format claude", "timeout": 10, "onFailure": "block" } ] } ] } }
```
Codex `~/.codex/hooks.json` (add under `hooks`):
```json
"PreToolUse": [ { "matcher": "Bash", "hooks": [ { "type": "command",
  "command": "node \"<HOME>/.agents/hooks/guard.mjs\" --format codex",
  "commandWindows": "node \"<HOME>/.agents/hooks/guard.mjs\" --format codex",
  "statusMessage": "Checking command safety", "timeout": 10 } ] } ]
```
Cursor `~/.cursor/hooks.json` (add under `hooks`):
```json
"beforeShellExecution": [ { "command": "node \"<HOME>/.agents/hooks/guard.mjs\" --format cursor", "timeout": 10, "failClosed": true } ]
```
Antigravity `~/.gemini/config/hooks.json` (top-level key):
```json
"agent-guard": { "PreToolUse": [ { "matcher": "run_command", "hooks": [
  { "type": "command", "command": "node \"<HOME>/.agents/hooks/guard.mjs\" --format agy", "timeout": 10 } ] } ] }
```
Muse Code `~/.config/muse/settings.json` (add under `hooks`):
```json
"PreToolUse": [ { "matcher": "^(shell|exec_command|bash)$", "hooks": [
  { "type": "command", "command": "node \"<HOME>/.agents/hooks/guard.mjs\" --format muse" } ] } ]
```

## Another machine

Claude Code: `claude plugin marketplace add <github-user>/<repo>` then `claude plugin install rnair-skills@rohit-agent-skills`. For everything else, clone the repo and run the installer.

### With `npx skills add`

The skills also install through the [`skills`](https://github.com/vercel-labs/skills) CLI, which finds each `skills/<name>/SKILL.md` and copies it into the agent you choose:

```
npx skills add rnair86/agent-files-and-skills --list                 # preview
npx skills add rnair86/agent-files-and-skills --skill '*' --agent claude-code
```

- Install all skills together, because they refer to each other by name.
- This installs skills only. The global `AGENTS.md` and the guard hooks are not included, and `agent-routing` expects `~/.agents/AGENTS.md`.
- Use the installer instead on the machine that holds this repo, so skills stay linked and update with the repo.
- Installing from a local clone also picks up the untracked `review-skill`; a GitHub install does not.

## Skills `build-ui` calls

`build-ui` routes front-end work to skills that are not in this repo. Install them separately; neither the installer nor `npx skills add` brings them in. If one is missing, the agent names it and asks whether to continue.

| Skill | Used for |
| :--- | :--- |
| `impeccable` | design brief, motion, critique, polish |
| `modern-web-guidance` | native browser patterns while coding |
| `web-design-guidelines` | code review of changed UI files |
| `mobile-native`, `break-ui`, `gestures` ([emilkowalski](https://github.com/emilkowalski)) | phone behavior, worst-case data, drag and swipe |

## Choosing reviewers

During `work-issue`, every ticket runs a self-review loop first (`review-diff` with own subagents, or single-pass fallback), and Medium/High tickets (3+ story points, unpointed tickets, or risky areas) then run a cross-family review loop. Outside `work-issue`, `review-diff` uses its own subagents unless self-review is requested or a request, calling skill, rules file, or multi-agent harness (such as Herdr or T3 Code) selects cross-family reviewers. To pick external reviewers yourself, name them in the request or add a line like this to `AGENTS.md` or `AGENTS.local.md`, in order of preference:

```
Reviewers: Codex / <model> / high, Antigravity / <model> / medium
```

## Credits

These skills borrow ideas and structure from three MIT-licensed projects. Thank you to their authors.

- [mattpocock/skills](https://github.com/mattpocock/skills): review axes, spec traceability, the smell baseline, and the `writing-for-agents` guidance used to edit these skills.
- [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills): severity levels, security and hardening checks, the mutation check, and the floor guard. `skills/review-diff/scripts/floor-guard.mjs` is adapted from `constraint-driven-development`.
- [obra/superpowers](https://github.com/obra/superpowers): `receiving-code-review`, the basis of `act-on-review`, and `requesting-code-review`, the source of spec silence and "declined to judge".

Their copyright notices are in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## License

MIT. See [LICENSE](LICENSE).
