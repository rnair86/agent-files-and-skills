REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
AGENTS="$HOME/.agents"
BACKUP="$AGENTS/backups/$(date +%Y%m%d-%H%M%S)"
DRY=false
if [ "${1:-}" = '--dry-run' ]; then DRY=true; shift; fi
if [ "$#" -ne 0 ]; then echo 'Expected only --dry-run' >&2; exit 1; fi
link() {
  local path="$1" target="$2"
  if [ -L "$path" ] && [ "$(readlink "$path")" = "$target" ]; then echo "ok       $path"; return; fi
  if $DRY; then echo "would link $path -> $target"; return; fi
  if [ -e "$path" ] && [ ! -L "$path" ]; then
    mkdir -p "$BACKUP"; mv "$path" "$BACKUP/$(echo "${path#$HOME/}" | tr '/' '_')"; echo "backup   $path"
  fi
  mkdir -p "$(dirname "$path")"
  ln -sfn "$target" "$path"; echo "linked   $path -> $target"
}
