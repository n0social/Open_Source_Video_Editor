#!/usr/bin/env bash
# B-0-02 / B-1.20-08: locate Tauri installer outputs for CI upload and release verification.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TAURI="$ROOT/src-tauri"

default_triple() {
  if [[ -n "${TARGET:-}" ]]; then
    echo "$TARGET"
    return 0
  fi
  rustc -vV | sed -n 's/^host: //p'
}

TRIPLE="${1:-$(default_triple)}"

candidates=(
  "$TAURI/target/$TRIPLE/release/bundle"
  "$TAURI/target/release/bundle"
)

found_any=0
shopt -s nullglob

for root in "${candidates[@]}"; do
  [[ -d "$root" ]] || continue
  echo "bundle root: $root"
  while IFS= read -r -d '' f; do
    echo "  artifact: $f"
    found_any=1
  done < <(
    find "$root" -type f \
      \( -name '*.deb' -o -name '*.AppImage' -o -name '*.rpm' \
      -o -name '*.dmg' -o -name '*.msi' -o -name '*.exe' -o -name '*.app' \) \
      -print0
  )
done

if [[ "$found_any" -eq 0 ]]; then
  echo "error: no installer artifacts under target/*/release/bundle (triple=$TRIPLE)" >&2
  exit 1
fi