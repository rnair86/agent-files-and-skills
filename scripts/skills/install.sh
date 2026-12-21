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
if command -v claude >/dev/null; then
  market=rohit-agent-skills
  plugin="rnair-skills@$market"
  old="agent-skills@$market"
  installed="$(claude plugin list 2>/dev/null || true)"
  if [[ "$installed" == *"$old"* ]]; then
    if $DRY; then echo "would uninstall $old"; else claude plugin uninstall "$old"; fi
  fi
  if [[ "$installed" == *"$plugin"* ]]; then
    echo "ok       Claude Code plugin $plugin"
  elif $DRY; then
    echo "would install $plugin"
  else
    if claude plugin marketplace list 2>/dev/null | grep -q "$market"; then claude plugin marketplace update "$market"
    else claude plugin marketplace add "$REPO"; fi
    claude plugin install "$plugin"
  fi
fi
