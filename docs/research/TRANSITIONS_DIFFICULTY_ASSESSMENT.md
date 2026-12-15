# Timeline transitions — difficulty assessment

**Branch:** `cursor/research-transitions-difficulty-8a33`  
**Status:** Research only (no implementation)  
**Last updated:** 2026-12-14  
**Baseline:** `origin/cursor/wave3-integration-8a33` (RenderEdit Studio / ClipCraft — Tauri + React + bundled FFmpeg)  
**Audience:** Coordinator (Sky), Agent-Transitions, export (S6), timeline UI (S2/S9), playback (S4)

**Companion docs:** [`transitions.md`](./transitions.md) · [`EFFECTS_DIFFICULTY_ASSESSMENT.md`](./EFFECTS_DIFFICULTY_ASSESSMENT.md) (transition rows in effects pack) · [`FEATURES.md`](../FEATURES.md) · [`BUILDSET.md`](../BUILDSET.md) · [`CLIP_SCHEMA.md`](../../clipcraft/src/CLIP_SCHEMA.md)

---

## 1. Executive summary

V1.14 **cross dissolve** is **shipped end-to-end**: timeline object, overlap duration math, inspector tab, and export via pairwise **`xfade=transition=fade`** + **`acrossfade`**. Extending to Premiere/Resolve-style **libraries** (wipes, dips, irises, slides) is **mostly small-to-medium** per type because overlap timing and segment merge plumbing already exist; the hard parts are **audio semantics per type**, **program-monitor preview**, **V2-track transitions**, and **transition picker UX** at scale.

| Metric | Count |
|--------|------:|
| **Transition families assessed** | 12 (+ cross dissolve shipped) |
| Difficulty **S** (per type after foundation) | 6 |
| Difficulty **M** | 4 |
| Difficulty **L** | 2 |
| **Foundation work items** | 5 (enum, Rust map, audio planner, preview tier, catalog UI) |

**Recommended first pack (post foundation):** Linear Wipe (4 directions), Dip to Black, Iris Round (`circleopen`).

**Honest parity:** FFmpeg `xfade` covers many NLE transitions visually; **dip-to-black audio** and **custom motion** (push/slide with separate backgrounds) diverge from Adobe defaults. **Real-time preview** of wipes will be approximate in WebView unless a canvas/WebGL compositor is invested in.

---

## 2. Codebase baseline (what exists today)

| Area | Location | State |
|------|----------|--------|
| **Transition type** | `clipcraft/src/types.ts` → `CrossDissolveTransition` only | `type: "crossDissolve"`; union not yet extensible in TS but JSON-friendly. |
| **Layout / edits** | `clipcraft/src/lib/transitions.ts` | Adjacency checks, default 12 frames, duration secs from sequence fps, exportable transition list. |
| **Timeline UI** | `TimelineChrome.tsx`, fade block rendering | Cross dissolve block; resize handles (V1.14-04). |
| **Inspector** | `InspectorTransitionsTab.tsx` | Add/remove cross dissolve; frame + second duration. **No type picker.** |
| **Export wire** | `ExportTransitionWire` in `clip-schema.ts`, `tauri.ts` | Sends `transition_type: "crossDissolve"` always. |
| **Rust wire** | `ExportTransition.transition_type: String` in `ffmpeg.rs` | Field exists; **ignored** in merge. |
| **Export merge** | `merge_pair_with_xfade` in `ffmpeg.rs` | Hard-coded `xfade=transition=fade`; `acrossfade` with `aformat` + `anullsrc` padding for missing audio. |
| **Planner** | `export_timeline` pairwise merge | When transitions present, re-encodes join path (no concat-copy across dissolve). |
| **Sequence** | V1.13 sequence fps/size on export | Required for frame-accurate duration and scale before `xfade`. |

**Not shipped:** transition library store, wipes/dips/irises on timeline, `transition_type` routing in Rust, per-type audio graphs, dissolve preview fidelity in program monitor, transitions on **V2** overlay cuts.

---

## 3. Shared foundation (blocks all new types)

| Work item | Difficulty | Notes |
|-----------|------------|-------|
| **T-01** Extend `TimelineTransition` union + project schema | **S** | Add enum variants; migration keeps `crossDissolve` as default. Optional `direction` / `holdBlackFrames` params. |
| **T-02** Map TS type → FFmpeg `xfade` name in Rust | **S** | `merge_pair_with_xfade(..., transition_name)`; validate against bundled `ffmpeg -filters`. |
| **T-03** Audio planner per transition family | **M** | Cross dissolve: keep `acrossfade`. Dip: `afade` out/in or split graph — **do not** reuse crossfade-only path. Wipes: usually `acrossfade` under wipe. |
| **T-04** Inspector + timeline affordances | **M** | Type picker or library drag; timeline block icon/label per type; same resize UX as dissolve. |
| **T-05** Preview tier | **M–L** | CSS `clip-path` / opacity for wipes & dips; irises need canvas mask; document “export truth” vs preview. |

**Without T-01–T-03, adding FFmpeg names is a one-line spike** — not shippable product (wrong audio on dips, no UI discovery).

---

## 4. Difficulty legend

| Size | Meaning |
|------|---------|
| **S** | Same overlap math as cross dissolve; change `xfade` transition name (and optionally audio stays `acrossfade`); ≤1 agent slice after foundation. |
| **M** | Different audio policy, extra params, or non-trivial preview; inspector/timeline polish. |
| **L** | V2 compositing, multi-track overlap, or preview/export parity requiring new playback engine work. |

---

## 5. Per-transition assessment

Assumes **adjacent V1 clips**, sequence-conformed segments, and **pairwise** merge (current architecture).

### 5.1 Shipped

| Transition | D | FFmpeg | Audio | Preview | Notes |
|------------|---|--------|-------|---------|-------|
| **Cross dissolve** | **S** | `xfade=transition=fade` | `acrossfade` + silence padding | Timeline block; program blend **partial** | Shipped; wire `transition_type` unused in Rust. |

### 5.2 FFmpeg `xfade` family (video overlap unchanged)

| Transition | D | FFmpeg `transition=` | Audio | Preview | Premiere parity |
|------------|---|----------------------|-------|---------|-----------------|
| **Linear wipe L/R/U/D** | **S** | `wipeleft`, `wiperight`, `wipeup`, `wipedown` | `acrossfade` (typical) | `clip-path` animate approx | Strong; angle UI can map to 4 presets first. |
| **Iris round open/close** | **S** | `circleopen`, `circleclose` (verify look vs `circlecrop`) | `acrossfade` | Radial CSS/canvas mask | Good for center iris; off-center iris needs params FFmpeg may lack. |
| **Cross dissolve (variant)** | **S** | `dissolve` vs `fade` | Same as fade | Same | Pick one name in catalog; avoid duplicate UX. |
| **Slide / push** | **M** | `slideleft`, `slideright`, … | `acrossfade` | Motion preview harder than wipe | Looks like push; differs from Premiere “push” with background track. |
| **Radial / clock wipe** | **S** | `radial`, `wipetl`, … | `acrossfade` | Canvas | Many presets; catalog curation needed. |
| **Zoom / squeeze** | **M** | `zoomin`, `squeezeh`, … | `acrossfade` | Weak in CSS | Acceptable stylized transitions. |

### 5.3 Dips and through-color

| Transition | D | FFmpeg | Audio | Preview | Premiere parity |
|------------|---|--------|-------|---------|-----------------|
| **Dip to black** | **M** | `xfade=transition=fadeblack` | **Not** simple `acrossfade`: fade out A, optional hold, fade in B (`afade` chain) | Opacity dip approx | Semantic match if audio ducks through silence. |
| **Dip to white** | **M** | `fadewhite` | Same as dip black | Flash approx | Same audio policy as black. |
| **Fade through dip (custom color)** | **L** | No single `xfade` for arbitrary color | Custom | WebGL | Defer; not in standard `xfade` enum. |

### 5.4 Non-`xfade` or composite (defer)

| Transition | D | Approach | Notes |
|------------|---|----------|-------|
| **Luma fade / film burn** | **L** | Custom shaders or multi-pass | Not in bundled `xfade` set; research only. |
| **Transition on V2 cut** | **L** | Compositor must overlap two overlay segments | V1.16 PiP path; separate from V1 edge model. |
| **Audio-only crossfade** | **M** | `acrossfade` without video `xfade` | Useful for J-cuts; different timeline UX (no video block). |

---

## 6. Transition library UX (Premiere / Resolve patterns)

| Feature | Difficulty | Notes |
|---------|------------|-------|
| **Single-type tab (today)** | — | Add cross dissolve on selected cut. |
| **Categorized library grid** | **M** | Thumbnails + search; store is **static JSON** in app (no cloud). |
| **Drag to edit point** | **M** | Hit-test edit point between clips; reject gaps/non-adjacency (existing rules). |
| **Favorites / recents** | **S** | localStorage or project metadata. |
| **Default duration prefs** | **S** | Global default frames (Premiere-style); still per-transition override. |
| **Replace transition type in place** | **S** | Keep `durationFrames`, swap `type` + params. |

**Scope guard:** V1.14 explicitly **no library store**; first library milestone is **post–V1.20** per BUILDSET — this assessment sizes **engineering**, not V1.14 re-scope.

---

## 7. Export & performance

| Topic | Difficulty | Detail |
|-------|------------|--------|
| **Pairwise N-clip chain** | **S** (existing) | Already re-encodes per join; wipes don’t change asymptotic cost. |
| **Single `filter_complex` chain** | **M** | Optional optimization; debugging harder than pairwise. |
| **Compact quality (720p)** | **S** | Scale segments **before** `xfade` (same as dissolve). |
| **Progress UX** | **S** | Reuse phases; message can include transition name. |
| **Bundled FFmpeg pin** | **S** | CI assert `xfade` supports chosen names (`FFMPEG.md`). |

**Risk:** Long exports on many joins — already true for dissolves; wipes don’t add a faster path.

---

## 8. Playback preview (S4)

| Approach | D | Fit |
|----------|---|-----|
| **Opacity-only dissolve** | **S** | Already partial; good enough for cross dissolve. |
| **CSS clip-path wipes** | **M** | Time-synced to playhead over overlap window. |
| **Canvas/WebGL mask** | **L** | Iris, radial, slide fidelity; matches export closer. |
| **FFmpeg frame server** | **XL** | Offline app shouldn’t depend on per-scrub encode. |

**Recommendation:** Ship **export-accurate** transitions first; label preview “approximate” for non-dissolve types until Pack 2 preview investment.

---

## 9. Phased rollout

### Pack 0 — Plumbing (prerequisite)

- T-01…T-03: enum, Rust `transition_type` map, audio planner for **dip** vs **crossfade** families.
- Unit tests: Rust golden strings for each mapped `xfade` name.

### Pack 1 — High-value types

| Deliver | Items |
|---------|--------|
| Video | Linear wipe (4 dirs), dip to black, iris round (open) |
| UI | Inspector type dropdown + static catalog section |
| Rationale | All use existing overlap model; teaches audio split for dips. |

### Pack 2 — Library polish

| Deliver | Items |
|---------|--------|
| Video | Slide/push presets, radial/clock wipes, dip to white |
| UI | Transitions tab library grid, favorites |
| Preview | Wipe clip-path prototype |

### Pack 3 — Advanced

| Deliver | Items |
|---------|--------|
| V2 transitions, luma/custom, J/L-cut audio-only | **L** items; separate BUILDSET-V2 entries |

---

## 10. Risks & dependencies

| Risk | Impact | Mitigation |
|------|--------|------------|
| `transition_type` ignored in Rust | User picks wipe, gets dissolve | T-02 gate + export integration test |
| Dip uses `acrossfade` | Audible bleed / wrong feel | T-03 audio planner; document in FEATURES |
| A1 detached under transition | Ambiguous mix | Follow-up policy in `transitions.md` §8.1 |
| Trim/split under transition | Broken edge IDs | Keep edge model on clip pair instances; validate on export |
| Preview ≠ export | Trust loss | Per-type preview badge |
| FFmpeg version drift | Missing wipe name | Bundle pin + `-filters` CI |

**Dependencies:** V1.13 sequence settings (shipped), V1.14 transition model (shipped), B-1.20 bundled FFmpeg (shipped on wave3), optional V1.16 V2 for overlay transitions.

---

## 11. FFmpeg `xfade` cheat sheet (planned catalog)

| User name | `transition=` | Pack |
|-----------|---------------|------|
| Cross dissolve | `fade` | **Shipped** |
| Dip to black | `fadeblack` | 1 |
| Dip to white | `fadewhite` | 2 |
| Wipe left/right/up/down | `wipeleft` … | 1 |
| Iris round | `circleopen` / `circleclose` | 1 |
| Slide left/right | `slideleft` … | 2 |
| Radial wipe | `radial` | 2 |

Validate on **bundled** binary only ([`FFMPEG.md`](../FFMPEG.md)).

---

## 12. References (repo)

| Resource | Path |
|----------|------|
| Transition research | `docs/research/transitions.md` |
| Export merge | `clipcraft/src-tauri/src/ffmpeg.rs` → `merge_pair_with_xfade`, `export_timeline` |
| Timeline transitions | `clipcraft/src/lib/transitions.ts` |
| Inspector | `clipcraft/src/components/inspector/InspectorTransitionsTab.tsx` |
| Wire types | `clipcraft/src/clip-schema.ts`, `clipcraft/src/lib/tauri.ts` |
| Combined effects+transitions assessment | `docs/research/EFFECTS_DIFFICULTY_ASSESSMENT.md` |

---

## 13. Decision log

| Date | Decision |
|------|----------|
| 2026-12-14 | Assessed transition expansion on `wave3-integration` baseline; cross dissolve treated as shipped S-tier. |
| 2026-12-14 | Pack 1 recommendation: wipes (4-dir), dip to black, iris round after T-01–T-03 foundation. |
| 2026-12-14 | Dips classified **M** primarily for **audio**, not video `xfade`. |
| 2026-12-14 | V2 transitions and custom luma remain **L** / post–V2 BUILDSET. |

*Author: research task `cursor/research-transitions-difficulty-8a33` (Sky / coordinator brief).*