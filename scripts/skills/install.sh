#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../common.sh" "$@"
roots=("$AGENTS/skills")
[ -d "$HOME/.gemini" ] && roots+=("$HOME/.gemini/config/skills")
for root in "${roots[@]}"; do
  for skill in "$REPO"/skills/*/; do skill="${skill%/}"; link "$root/$(basename "$skill")" "$skill"; done
  for l in "$root"/*; do
    if [ -L "$l" ] && [[ "$(readlink "$l")" == "$REPO/skills/"* ]] && [ ! -e "$l" ]; then
      if $DRY; then echo "would remove $l"; else unlink "$l"; echo "removed  $l"; fi
    fi
  done
done
if command -v claude >/dev/null && ! claude plugin marketplace list 2>/dev/null | grep -q rohit-agent-skills; then
  if $DRY; then echo 'would add Claude marketplace and install plugin'
  else claude plugin marketplace add "$REPO" && claude plugin install agent-skills@rohit-agent-skills; fi
fi
