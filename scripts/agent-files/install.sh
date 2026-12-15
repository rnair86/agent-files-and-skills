#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../common.sh" "$@"
link "$AGENTS/AGENTS.md" "$REPO/AgentFiles/AGENTS.md"
if [ ! -e "$AGENTS/AGENTS.local.md" ]; then
  if $DRY; then echo "would create $AGENTS/AGENTS.local.md"
  else mkdir -p "$AGENTS"; cp "$REPO/AGENTS.local.template.md" "$AGENTS/AGENTS.local.md"; echo "created  $AGENTS/AGENTS.local.md"; fi
fi
