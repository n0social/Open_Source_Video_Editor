#!/usr/bin/env bash
# B-1.20-01: Verify FFmpeg/ffprobe are staged for Tauri resources and present in installer output.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TAURI="$ROOT/src-tauri"

default_triple() {
  if [[ -n "${TARGET:-}" ]]; then
    echo "$TARGET"
    return 0
  fi
  if [[ -n "${CLIPCRAFT_TARGET_TRIPLE:-}" ]]; then
    echo "$CLIPCRAFT_TARGET_TRIPLE"
    return 0
  fi
  rustc -vV | sed -n 's/^host: //p'
}

usage() {
  cat <<EOF
Usage:
  $(basename "$0") staged [TARGET_TRIPLE]
  $(basename "$0") installer [TARGET_TRIPLE] [ARTIFACT]

Modes:
  staged     Require src-tauri/binaries/<triple>/{ffmpeg,ffprobe} (run after bundle-ffmpeg.sh).
  installer  Require bundled tools inside a built installer (.deb path or bundle root directory).

  ARTIFACT   Optional path to a .deb or directory to search; otherwise scans Tauri bundle output.

See docs/FFMPEG.md (development vs shipped paths).
EOF
}

verify_staged() {
  local triple="$1"
  local dir="$TAURI/binaries/$triple"
  local missing=0
  for tool in ffmpeg ffprobe; do
    if [[ ! -f "$dir/$tool" ]]; then
      echo "error: missing staged $dir/$tool (run bundle-ffmpeg.sh for $triple)" >&2
      missing=1
      continue
    fi
    if [[ ! -x "$dir/$tool" ]]; then
      echo "error: $dir/$tool is not executable" >&2
      missing=1
      continue
    fi
    echo "  staged ok: $dir/$tool"
  done
  if [[ "$missing" -ne 0 ]]; then
    exit 1
  fi
  echo "staged bundled FFmpeg verified for $triple"
}

find_deb_artifact() {
  local triple="$1"
  local deb=""
  local candidates=(
    "$TAURI/target/$triple/release/bundle/deb"
    "$TAURI/target/release/bundle/deb"
  )
  for dir in "${candidates[@]}"; do
    [[ -d "$dir" ]] || continue
    while IFS= read -r -d '' f; do
      [[ -f "$f" ]] || continue
      deb="$f"
      break 2
    done < <(find "$dir" -maxdepth 1 -type f -name '*.deb' -print0)
  done
  if [[ -z "$deb" ]]; then
    echo "error: no .deb under target/*/release/bundle/deb (triple=$triple)" >&2
    return 1
  fi
  echo "$deb"
}

verify_deb_contents() {
  local deb="$1"
  local triple="$2"
  if ! command -v dpkg-deb >/dev/null 2>&1; then
    echo "error: dpkg-deb required to verify $deb" >&2
    return 1
  fi
  local listing
  listing="$(dpkg-deb -c "$deb")"
  for tool in ffmpeg ffprobe; do
  if ! echo "$listing" | grep -q "binaries/$triple/$tool"; then
      echo "error: $deb does not contain binaries/$triple/$tool" >&2
      return 1
    fi
    echo "  installer ok: binaries/$triple/$tool (in $deb)"
  done
  echo "installer bundled FFmpeg verified in $(basename "$deb")"
}

verify_directory_tree() {
  local root="$1"
  local triple="$2"
  local found=0
  while IFS= read -r -d '' f; do
    echo "  installer ok: ${f#$root/}"
    found=1
  done < <(find "$root" -type f \( -path "*/binaries/$triple/ffmpeg" -o -path "*/binaries/$triple/ffprobe" \) -print0)

  if [[ "$found" -eq 0 ]]; then
    echo "error: no binaries/$triple/{{ffmpeg,ffprobe}} under $root" >&2
    return 1
  fi
  echo "installer bundled FFmpeg verified under $root"
}

verify_installer() {
  local triple="$1"
  local artifact="${2:-}"

  if [[ -z "$artifact" ]]; then
    artifact="$(find_deb_artifact "$triple")"
  fi

  if [[ -f "$artifact" && "$artifact" == *.deb ]]; then
    verify_deb_contents "$artifact" "$triple"
    return 0
  fi

  if [[ -d "$artifact" ]]; then
    verify_directory_tree "$artifact" "$triple"
    return 0
  fi

  echo "error: installer artifact not found or unsupported: ${artifact:-<auto>}" >&2
  exit 1
}

MODE="${1:-}"
shift || true

if [[ "$MODE" == "-h" || "$MODE" == "--help" || -z "$MODE" ]]; then
  usage
  exit 0
fi

TRIPLE="${1:-$(default_triple)}"
shift || true
ARTIFACT="${1:-}"

case "$MODE" in
  staged)
    verify_staged "$TRIPLE"
    ;;
  installer)
    verify_installer "$TRIPLE" "$ARTIFACT"
    ;;
  *)
    echo "error: unknown mode $MODE" >&2
    usage >&2
    exit 2
    ;;
esac