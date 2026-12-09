#!/usr/bin/env bash
# WSL version of install.ps1. Safe to re-run.
# Usage: bash "/mnt/d/Agent Skills/scripts/install-wsl.sh"   (needs node in WSL)
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
AGENTS="$HOME/.agents"
BACKUP="$AGENTS/backups/$(date +%Y%m%d-%H%M%S)"

link() { # link <path> <target>: skip if correct, replace old symlinks, back up real files/folders
  local path="$1" target="$2"
  if [ -L "$path" ] && [ "$(readlink "$path")" = "$target" ]; then echo "ok       $path"; return; fi
  if [ -e "$path" ] && [ ! -L "$path" ]; then
    mkdir -p "$BACKUP"; mv "$path" "$BACKUP/$(echo "${path#$HOME/}" | tr '/' '_')"; echo "backup   $path"
  fi
  mkdir -p "$(dirname "$path")"
  ln -sfn "$target" "$path"; echo "linked   $path -> $target"
}

link "$AGENTS/AGENTS.md" "$REPO/AgentFiles/AGENTS.md"
[ -e "$AGENTS/AGENTS.local.md" ] || { cp "$REPO/AGENTS.local.template.md" "$AGENTS/AGENTS.local.md"; echo "created  $AGENTS/AGENTS.local.md"; }
link "$AGENTS/hooks" "$REPO/hooks"

roots=("$AGENTS/skills")
[ -d "$HOME/.gemini" ] && roots+=("$HOME/.gemini/config/skills")
for root in "${roots[@]}"; do
  for skill in "$REPO"/skills/*/; do
    skill="${skill%/}"; link "$root/$(basename "$skill")" "$skill"
  done
  for l in "$root"/*; do # drop links to skills removed from the repo
    if [ -L "$l" ] && [[ "$(readlink "$l")" == "$REPO/skills/"* ]] && [ ! -e "$l" ]; then unlink "$l"; echo "removed  $l"; fi
  done
done

command -v node >/dev/null || { echo "node not found in WSL. Install it, then re-run." >&2; exit 1; }
node "$REPO/setup/wire-hooks.mjs"

if command -v claude >/dev/null && ! claude plugin marketplace list 2>/dev/null | grep -q rohit-agent-skills; then
  claude plugin marketplace add "$REPO" && claude plugin install agent-skills@rohit-agent-skills
fi
echo; echo "Done. Test with: node \"$REPO/hooks/guard.test.mjs\""
