# RenderEdit Studio release & bundle artifacts (B-0-02 / B-1.20-08)

## Workflows

| Workflow | Trigger | Purpose |
|----------|---------|---------|
| [`.github/workflows/clipcraft-ci.yml`](../.github/workflows/clipcraft-ci.yml) | Push / PR touching `clipcraft/` | Fast checks + **Linux `tauri build` smoke** (`.deb` only) |
| [`.github/workflows/clipcraft-release.yml`](../.github/workflows/clipcraft-release.yml) | Tag `v*` / `clipcraft-v*` or `workflow_dispatch` | Matrix build Win / macOS / Linux; draft GitHub Release on tag |

## Before `tauri build`

1. `npm ci` and `npm run build` (or let Tauri run `beforeBuildCommand`).
2. Stage bundled FFmpeg for the **same triple** as the app build (`TARGET` must match `tauri build --target` when cross-compiling):

   ```bash
   # Linux CI / release (ffmpeg from apt)
   clipcraft/scripts/bundle-ffmpeg.sh x86_64-unknown-linux-gnu
   clipcraft/scripts/verify-bundled-ffmpeg.sh staged x86_64-unknown-linux-gnu
   ```

3. Build installers. Release matrix passes `--target <triple>`; PR smoke uses the native host triple (no `--target`).

4. On Linux CI/release, confirm FFmpeg landed in the `.deb`:

   ```bash
   clipcraft/scripts/verify-bundled-ffmpeg.sh installer x86_64-unknown-linux-gnu
   ```

See [`docs/FFMPEG.md`](FFMPEG.md) for **development vs shipped** paths.

## Installer output paths (Tauri 2)

After a successful build, bundles land under `clipcraft/src-tauri/target/`:

| Build command | Typical bundle root |
|---------------|---------------------|
| `tauri build` (native, no `--target`) | `src-tauri/target/release/bundle/` |
| `tauri build --target <triple>` | `src-tauri/target/<triple>/release/bundle/` |

Per-format subfolders (examples):

- **Linux:** `bundle/deb/*.deb`, `bundle/appimage/*.AppImage`, `bundle/rpm/*.rpm`
- **macOS:** `bundle/macos/*.dmg`, `bundle/macos/*.app`
- **Windows:** `bundle/msi/*.msi`, `bundle/nsis/*.exe`

Verify locally or in CI:

```bash
clipcraft/scripts/collect-bundle-artifacts.sh [TARGET_TRIPLE]
```

CI/release upload steps glob both `target/<triple>/release/bundle/**` and `target/release/bundle/**` so native and cross-target builds are covered.

## Tagging a release

1. Merge integration branch `cursor/clipcraft-mvp-8a33`.
2. Ensure **RenderEdit Studio CI** is green (includes Linux Tauri smoke).
3. Tag from the commit to ship, e.g. `v0.20.0-mvp` (MVP integration — see [`SHIP_V1.20.md`](./SHIP_V1.20.md)) or `clipcraft/scripts/tag-mvp-release.sh`.
4. Watch **RenderEdit Studio Release** — matrix artifacts upload to the draft release on tag push.
5. Publish the draft after smoke-testing one installer per platform.

**B-0-02** is **complete** for Train A when a tagged release run uploads installers successfully; until then, the Linux smoke job proves the bundler path on every PR.