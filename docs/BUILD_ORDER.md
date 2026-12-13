# Build order sheet (immediate sprint)

**Full roadmap:** [`BUILDSET.md`](./BUILDSET.md) — every V1.0–V1.20 feature with Build IDs, workstreams, and mockup mapping.

**Purpose:** What we code **first** (V1.0 slice of the buildset).  
**UI source of truth:** [`images/editor-ui-target-render.png`](./images/editor-ui-target-render.png) + [`images/mockup-source.html`](./images/mockup-source.html)  
**Feature source of truth:** [`FEATURES.md`](./FEATURES.md)  
**Palette / tokens:** [`../clipcraft/src/styles/tokens.css`](../clipcraft/src/styles/tokens.css)

**Already in code (keep, refactor in place):** FFmpeg probe/export (Rust), editor state (trim/slice/reorder), basic toolbar timeline + inspector, import/export dialogs.

**Out of scope for this build pass:** V1.1+ source monitor, V2/A2 tracks, Effects/Transitions tabs (UI shells only until features land).

---

## How to read this sheet

| Column | Meaning |
|--------|---------|
| **Order** | Do in sequence unless marked parallel |
| **Blocked by** | Must finish these first |
| **Done when** | Objective exit criteria |

---

## Phase 0 — Repo & toolchain (Day-zero)

| Order | Work item | Blocked by | Done when |
|-------|-----------|------------|-----------|
| **0.1** | Pin Rust toolchain (`rust-toolchain.toml` ≥ 1.92 for Tauri 2.13) + document in README | — | `cargo check` in `clipcraft/src-tauri` passes in CI/dev |
| **0.2** | Add GitHub Actions: `npm run build` + `cargo check` (Linux); optional matrix Win/macOS later | 0.1 | PR checks green on main branch workflow |
| **0.3** | Rename codename paths when product name chosen (optional; can slip) | — | — |

---

## Phase 1 — Application shell (match mockup layout)

_Goal: empty shell looks like the reference image; no new editing features yet._

| Order | Work item | Blocked by | Done when |
|-------|-----------|------------|-----------|
| **1.1** | Split `App.tsx` into layout regions: `TopBar`, `MediaBin`, `ProgramMonitor`, `Inspector`, `TimelinePanel` | 0.1 | Regions match mockup grid (media full-height left; program top-center; timeline bottom-center; inspector full-height right) |
| **1.2** | Apply `tokens.css` globally; remove stray hardcoded colors from legacy `App.css` | 1.1 | All surfaces use `--cc-*` only |
| **1.3** | **Top bar:** logo, project title placeholder, Export / settings / help — **no** play or skip buttons | 1.1 | Matches mockup after duplicate-control removal |
| **1.4** | Tab chrome: Media **Project Media \| Templates** (Templates disabled), Inspector **Edit \| Effects \| Transitions** (latter two placeholder) | 1.1 | Tabs render; only active tab content required for V1.0 |
| **1.5** | Program monitor: large preview area + **bottom transport only** (timecode, ⏮ ◀ ▶ ▶▶ ⏭, Fit placeholder) | 1.1 | Layout matches mockup; controls can be stubbed |
| **1.6** | Timeline chrome: tool strip, track headers (V1 only for V1.0), zoom/snapping UI stub, footer | 1.1 | V1 row functional; A1 row hidden or labelled “coming” until V1.7 |

---

## Phase 2 — Wire existing editor engine into new shell

_Goal: behaviors that already work in the old layout work in the new layout._

| Order | Work item | Blocked by | Done when |
|-------|-----------|------------|-----------|
| **2.1** | Move `useEditor` state to app root; pass props into new components | 1.1 | No regression in clip list / playhead |
| **2.2** | **Program monitor:** bind `convertFileSrc` preview + existing play/pause/scrub | 1.5, 2.1 | Scrubber drives playhead; video follows selection |
| **2.3** | **Timeline:** reconnect clip blocks, selection, playhead, slice targets | 1.6, 2.1 | Same as current timeline behavior |
| **2.4** | **Inspector (Edit tab):** trim in/out, split, delete, reorder — from current `Inspector.tsx` | 1.4, 2.1 | All V1.0 edit actions work |
| **2.5** | **Top bar:** Import → existing `pickMediaFiles`; Export → existing export flow + quality preset | 1.3, 2.1 | End-to-end import/export in new UI |
| **2.6** | **Toolbar / shortcuts:** Slice on bar + `S`; `Space` play; remove duplicate transport from header | 2.2 | Matches BUILD_ORDER transport rule |

---

## Phase 3 — Media bin (V1.0 gap)

| Order | Work item | Blocked by | Done when |
|-------|-----------|------------|-----------|
| **3.1** | Asset model: imported files live in bin state (not only as timeline clips) | 2.1 | Import adds to bin **and** can append to timeline (current behavior) |
| **3.2** | Bin grid UI: filename, duration; search filters list (client-side) | 3.1, 1.4 | Matches mockup left column |
| **3.3** | Double-click bin item → append to timeline (V1.0); double-click does **not** open source monitor yet (V1.1) | 3.2 | Documented in UI hint |
| **3.4** | Thumbnails (optional V1.0.1): ffmpeg frame grab to temp cache | 3.2 | First frame shows in tile; failure shows icon fallback |

---

## Phase 4 — Inspector polish (Edit tab, mockup parity)

| Order | Work item | Blocked by | Done when |
|-------|-----------|------------|-----------|
| **4.1** | Show selected clip name + duration at top of Edit tab | 2.4 | Like mockup header |
| **4.2** | Style trim fields + actions to match mockup density | 1.2, 2.4 | Visual pass vs reference PNG |
| **4.3** | Transform / Color / Video sections: **collapsed or “V1.13+”** stubs — no fake sliders that do nothing | 4.2 | Clear disabled state or hidden until implemented |

---

## Phase 5 — Status, errors, and desktop polish

| Order | Work item | Blocked by | Done when |
|-------|-----------|------------|-----------|
| **5.1** | Status footer: export progress, FFmpeg detected/missing message | 2.5 | User sees actionable FFmpeg errors |
| **5.2** | Project title: default “Untitled” until project save (V1.2) | 1.3 | Editable label optional for V1.0 |
| **5.3** | `tauri dev` smoke test on Linux; document Win/macOS prerequisites | 0.1, 2.5 | README quick start verified |
| **5.4** | Window min size matches mockup aspect (~1280×800) | 1.1 | `tauri.conf.json` updated |

---

## Phase 6 — Shippable V1.0 binary

| Order | Work item | Blocked by | Done when |
|-------|-----------|------------|-----------|
| **6.1** | Bundle FFmpeg in installer **or** first-run wizard pointing to install | 5.3 | New user can export without reading wiki |
| **6.2** | GitHub Release workflow: build `.AppImage` / `.msi` / `.dmg` | 0.2, 6.1 | Artifact attached to release |
| **6.3** | Mark V1.0 checkboxes in `FEATURES.md` | 6.2 | Checklist reflects reality |

---

## What I will work on first (this agent’s queue)

Starting immediately after this sheet lands, **in this order:**

1. **0.1** — Fix Rust/Tauri build on CI (toolchain pin, `cargo check`).
2. **1.1 → 1.3** — New layout components + top bar (no duplicate transport).
3. **1.2** — Token-driven theme pass.
4. **2.1 → 2.6** — Re-hook editor logic (preview, timeline, inspector, import/export).
5. **3.1 → 3.2** — Media bin list/grid + search.
6. **5.1** — Status line and FFmpeg messaging.

Phases **4.3**, **6.x** follow in the same PR series or a fast follow PR depending on CI time.

---

## Parallel work (can split later)

| Track | Items | Owner hint |
|-------|-------|------------|
| **Rust / FFmpeg** | Export presets tuning, bundled FFmpeg, progress parse | Backend-focused |
| **UI** | Layout, bin, inspector styling | Frontend-focused |
| **Release** | Actions, installers, signing | Infra |

---

## Deferred to later versions (see BUILDSET)

Everything in **V1.1–V1.20** is planned in [`BUILDSET.md`](./BUILDSET.md), including: source monitor, projects, JKL, snap/zoom, ripple/slip/slide, audio tracks, V2, transitions, titles, markers, bundled FFmpeg, and HW encode.

---

## References

| Doc | Role |
|-----|------|
| [`BUILDSET.md`](./BUILDSET.md) | **Full** V1.0–V1.20 build plan |
| [`BUILD_ORDER.md`](./BUILD_ORDER.md) | This sprint (V1.0 only) |
| [`FEATURES.md`](./FEATURES.md) | Feature checklists |
| [`CLIPCRAFT_PRODUCT_SPEC.md`](./CLIPCRAFT_PRODUCT_SPEC.md) | Behavior details |
| [`images/editor-ui-target-render.png`](./images/editor-ui-target-render.png) | Visual target |

---

*Last updated: 2026-12-13 — revise order when V1.0 ships or product name is finalized.*