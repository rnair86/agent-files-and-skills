#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../common.sh" "$@"
if command -v bun >/dev/null; then runtime=bun
elif command -v node >/dev/null; then runtime=node
else echo 'Bun or Node.js must be on PATH.' >&2; exit 1; fi
link "$AGENTS/hooks" "$REPO/hooks"
args=(--runtime "$runtime")
if $DRY; then args+=(--dry-run); fi
"$runtime" "$REPO/setup/wire-hooks.mjs" "${args[@]}"
echo "Test with: $runtime \"$REPO/hooks/guard.test.mjs\""
