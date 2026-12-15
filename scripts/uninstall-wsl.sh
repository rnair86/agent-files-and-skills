#!/usr/bin/env bash
set -euo pipefail
scripts="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
component="${1:-}"
if [ -z "$component" ]; then
  printf '1. Agent files\n2. Skills\n3. Hooks\n4. All\n'
  read -r -p 'Choose what to uninstall (1-4): ' choice
  case "$choice" in 1) component=agent-files;; 2) component=skills;; 3) component=hooks;; 4) component=all;; *) echo 'Invalid choice.' >&2; exit 1;; esac
else shift; fi
case "$component" in agent-files|skills|hooks|all) ;; *) echo 'Invalid component.' >&2; exit 1;; esac
if command -v bun >/dev/null; then runtime=bun
elif command -v node >/dev/null; then runtime=node
else echo 'Bun or Node.js must be on PATH.' >&2; exit 1; fi
"$runtime" "$scripts/uninstall.mjs" "$component" "$@"
