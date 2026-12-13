#!/usr/bin/env bash
# Stub for B-1.20-01 / B-1.20-08: populate src-tauri/binaries/<triple>/ before release builds.
# See docs/FFMPEG.md for the full approach.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TRIPLE="${1:-$(rustc -vV | sed -n 's/^host: //p')}"
DEST="$ROOT/src-tauri/binaries/$TRIPLE"

echo "FFmpeg bundle stub (not implemented)."
echo "  Target triple: $TRIPLE"
echo "  Would install ffmpeg + ffprobe into: $DEST"
echo "  Next steps: download LGPL builds per OS, add to tauri bundle.resources, update resolve_ffmpeg() in ffmpeg.rs."
exit 0