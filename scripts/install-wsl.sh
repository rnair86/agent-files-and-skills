#!/usr/bin/env bash
set -euo pipefail
SCRIPTS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
component="${1:-}"
if [ -z "$component" ]; then
  printf '1. Agent files\n2. Skills\n3. Hooks\n4. All\n'
  read -r -p 'Choose what to install (1-4): ' choice
  case "$choice" in 1) component=agent-files;; 2) component=skills;; 3) component=hooks;; 4) component=all;; *) echo 'Invalid choice.' >&2; exit 1;; esac
fi
case "$component" in
  all) components=(agent-files skills hooks);;
  agent-files|skills|hooks) components=("$component");;
  *) echo 'Usage: install-wsl.sh [agent-files|skills|hooks|all] [--dry-run]' >&2; exit 1;;
esac
if [[ "$component" == all || "$component" == hooks ]] && ! command -v bun >/dev/null && ! command -v node >/dev/null; then
  echo 'Bun or Node.js must be on PATH to install hooks.' >&2
  exit 1
fi
shift || true
for item in "${components[@]}"; do
  printf '\nInstalling %s\n' "$item"
  bash "$SCRIPTS/$item/install.sh" "$@"
done
