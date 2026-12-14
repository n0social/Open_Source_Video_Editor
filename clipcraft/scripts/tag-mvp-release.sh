#!/usr/bin/env bash
# Tag RenderEdit Studio MVP on the integration branch (BUILD_QUEUE V1.20 / 1c stub).
set -euo pipefail

TAG="${1:-v0.20.0-mvp}"
BRANCH="${2:-cursor/clipcraft-mvp-8a33}"

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

if ! git diff-index --quiet HEAD --; then
  echo "Working tree dirty — commit or stash before tagging." >&2
  exit 1
fi

git fetch origin "$BRANCH"
git checkout "$BRANCH"
git pull origin "$BRANCH"

if git rev-parse "$TAG" >/dev/null 2>&1; then
  echo "Tag $TAG already exists locally." >&2
  exit 1
fi

git tag -a "$TAG" -m "RenderEdit Studio MVP 0.20.0 — V1.0–V1.19 + ship polish"
echo "Created tag $TAG on $(git rev-parse --short HEAD)"
echo "Push with: git push origin $TAG"