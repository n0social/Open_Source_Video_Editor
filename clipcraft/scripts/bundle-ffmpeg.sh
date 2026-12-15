#!/usr/bin/env bash
# Populate src-tauri/binaries/<target-triple>/ for bundled FFmpeg (B-1.20-01).
# See docs/FFMPEG.md. Large release binaries are not committed; CI/release runs this script.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"

# Match clipcraft/src-tauri/build.rs: Cargo sets TARGET for the compile triple
# (CLIPCRAFT_TARGET_TRIPLE). Host triple from rustc only applies to native builds.
default_target_triple() {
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

TRIPLE="${1:-$(default_target_triple)}"
DEST="$ROOT/src-tauri/binaries/$TRIPLE"
MODE="${CLIPCRAFT_FFMPEG_BUNDLE_MODE:-from-path}"

usage() {
  cat <<EOF
Usage: $(basename "$0") [TARGET_TRIPLE]

  TARGET_TRIPLE  Cargo compile triple (default: \$TARGET, else \$CLIPCRAFT_TARGET_TRIPLE, else rustc host)

Environment:
  TARGET / CLIPCRAFT_TARGET_TRIPLE   Same triple as clipcraft build.rs (must match binaries/ folder name)
  CLIPCRAFT_FFMPEG_BUNDLE_MODE   from-path (default) | dry-run
  FFMPEG_SRC                     Directory containing ffmpeg/ffprobe (from-path only)
  FFMPEG_DOWNLOAD_URL            Optional .tar.xz/.zip URL — not implemented; use INF job

Copies ffmpeg + ffprobe into:
  $ROOT/src-tauri/binaries/<triple>/

Examples:
  # Dev: copy from PATH
  ./scripts/bundle-ffmpeg.sh

  # Copy from a local staging folder (e.g. CI artifact)
  FFMPEG_SRC=/tmp/ffmpeg-build ./scripts/bundle-ffmpeg.sh x86_64-unknown-linux-gnu

EOF
}

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  usage
  exit 0
fi

mkdir -p "$DEST"

dest_binary_name() {
  local name="$1"
  if [[ "$TRIPLE" == *windows* ]]; then
    echo "${name}.exe"
  else
    echo "$name"
  fi
}

copy_binary() {
  local name="$1"
  local src="$2"
  local dest_name
  dest_name="$(dest_binary_name "$name")"
  local dest="$DEST/$dest_name"
  if [[ ! -f "$src" ]]; then
    echo "error: missing $src" >&2
    return 1
  fi
  cp -f "$src" "$dest"
  chmod +x "$dest" 2>/dev/null || true
  echo "  installed $dest"
}

copy_windows_ffmpeg_dlls() {
  [[ "$TRIPLE" == *windows* ]] || return 0
  local bin_dir="${FFMPEG_BIN%/*}"
  [[ -d "$bin_dir" ]] || return 0
  shopt -s nullglob
  for dll in "$bin_dir"/*.dll; do
    cp -f "$dll" "$DEST/"
    echo "  installed $DEST/$(basename "$dll")"
  done
  shopt -u nullglob
}

resolve_src() {
  local name="$1"
  if [[ -n "${FFMPEG_SRC:-}" ]]; then
    if [[ -f "$FFMPEG_SRC/$name" ]]; then
      echo "$FFMPEG_SRC/$name"
      return 0
    fi
    if [[ -f "$FFMPEG_SRC/$name.exe" ]]; then
      echo "$FFMPEG_SRC/$name.exe"
      return 0
    fi
  fi
  command -v "$name" || true
}

if [[ "$MODE" == "dry-run" ]]; then
  echo "dry-run: would install ffmpeg + ffprobe into $DEST (triple=$TRIPLE)"
  exit 0
fi

if [[ -n "${FFMPEG_DOWNLOAD_URL:-}" ]]; then
  echo "error: FFMPEG_DOWNLOAD_URL fetch is not implemented in this script yet." >&2
  echo "       Download LGPL builds in CI, set FFMPEG_SRC, then re-run." >&2
  exit 2
fi

if [[ "$MODE" != "from-path" ]]; then
  echo "error: unknown CLIPCRAFT_FFMPEG_BUNDLE_MODE=$MODE" >&2
  exit 2
fi

echo "Bundling FFmpeg for $TRIPLE → $DEST"

FFMPEG_BIN="$(resolve_src ffmpeg)"
FFPROBE_BIN="$(resolve_src ffprobe)"

if [[ -z "$FFMPEG_BIN" || -z "$FFPROBE_BIN" ]]; then
  cat >&2 <<EOF
error: ffmpeg and/or ffprobe not found.
  Install FFmpeg (e.g. apt install ffmpeg) or set FFMPEG_SRC to a directory with both binaries.
  See docs/FFMPEG.md.
EOF
  exit 1
fi

copy_binary "ffmpeg" "$FFMPEG_BIN"
copy_binary "ffprobe" "$FFPROBE_BIN"
copy_windows_ffmpeg_dlls

echo "Done. Release builds ship via tauri.conf.json bundle.resources (binaries/). Run tauri build after bundling."