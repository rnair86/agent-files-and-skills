# Agent Skills

Master copy of my agent setup: global rules, skills, and the destructive-command guard. Edit here; every agent picks it up.

```
AGENTS.md                  rules for working on this repo (agent-facing, not installed)
AgentFiles/AGENTS.md       global rules        -> ~/.agents/AGENTS.md (symlink)
AGENTS.local.template.md   copied once to      ~/.agents/AGENTS.local.md (not tracked)
skills/<name>/SKILL.md     one junction each   -> ~/.agents/skills/<name>, ~/.gemini/config/skills/<name>
  references/, scripts/    optional, loaded or run on demand (review-diff has both)
hooks/                     junction            -> ~/.agents/hooks
  guard.mjs                the guard (single source of truth for all rules)
  guard.test.mjs           72 block/allow cases
  codex-guard.rules        Codex prefix-rule backup
  opencode-plugin.js       OpenCode plugin (imports guard.mjs)
setup/wire-hooks.mjs       adds the guard to each agent's config (shared by both installers)
.claude-plugin/            Claude Code marketplace + plugin (serves skills/)
scripts/install.ps1, install-wsl.sh   installers
```

## Install

Windows (PowerShell 7, Node.js on PATH):
```powershell
cd "D:\Agent Skills"
git init; git add -A; git commit -m "chore: initial agent setup"
pwsh -File .\scripts\install.ps1 -WhatIf   # preview
pwsh -File .\scripts\install.ps1
node .\hooks\guard.test.mjs        # expect: all 72 cases pass
```

WSL (needs `node` inside WSL):
```bash
bash "/mnt/d/Agent Skills/scripts/install-wsl.sh"
```

Then:
1. Codex: run `codex`, open `/hooks`, trust the new `PreToolUse` hook. Codex skips changed hooks until trusted.
2. Restart every open agent session. Hooks load at session start.
3. Run the canary test below in each agent.

Re-run the installer after adding a skill. Edits to existing skills, `AgentFiles/AGENTS.md`, and `guard.mjs` apply on the next session with no re-run. Exception: `codex-guard.rules` and `opencode-plugin.js` are copied, so re-run after editing those two.

## Where each agent gets what

| Agent | Skills from | Guard mechanism | Confidence |
| :--- | :--- | :--- | :--- |
| Claude Code | plugin `agent-skills@rohit-agent-skills` | `~/.claude/settings.json` PreToolUse on `Bash\|PowerShell`, `onFailure: block` | Official docs, tested |
| Codex | `~/.agents/skills` | `~/.codex/hooks.json` PreToolUse on `Bash` + `~/.codex/rules/agent-guard.rules` | Official docs, rules tested with `codex execpolicy check` |
| Cursor CLI (+ Grok in Cursor) | `~/.agents/skills` | `~/.cursor/hooks.json` `beforeShellExecution`, `failClosed` + `Shell(pkill)`, `Shell(killall)` deny | Docs, see caveat |
| Antigravity (`agy`) | `~/.gemini/config/skills` | `~/.gemini/config/hooks.json` PreToolUse on `run_command` | Official docs |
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

Claude Code: `claude plugin marketplace add <github-user>/<repo>` then `claude plugin install agent-skills@rohit-agent-skills`. For everything else, clone the repo and run the installer.

## Choosing reviewers

`review-diff` uses its own subagents unless the request, a calling skill, or a rules file asks for reviewers from another model family, or it runs in a multi-agent harness such as Herdr or T3 Code. To pick the reviewers yourself, name them in the request or add a line like this to `AGENTS.md` or `AGENTS.local.md`, in order of preference:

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
