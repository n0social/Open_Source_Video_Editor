# RenderEdit transition families — difficulty assessment (research only)

**Branch:** `cursor/research-transitions-difficulty-8a33`  
**Base:** `cursor/wave3-integration-8a33`  
**Status:** Research — no implementation  
**Last updated:** 2026-12-14  
**Product:** RenderEdit (ClipCraft codebase) · export stack FFmpeg **`xfade`** / **`acrossfade`**

**Companion:** [`transitions.md`](./transitions.md) (V1.14 cross-dissolve plan) · [`FFMPEG.md`](../FFMPEG.md)

---

## Executive summary

Difficulty key: **S** = small (days of focused work once foundation lands), **M** = medium, **L** = large, **XL** = extra-large / different product surface.

| Family | Item | Difficulty | Shipped? | FFmpeg primary | Audio default | UI/schema lift |
|--------|------|------------|----------|----------------|---------------|----------------|
| **Dissolve** | Cross Dissolve | **S** | **Yes** (export + timeline UI) | `xfade=transition=fade` | `acrossfade` (tri/tri) | Baseline (`crossDissolve`) |
| **Dissolve** | Additive Dissolve | **S** | No | `xfade=transition=dissolve` | `acrossfade` | Enum + name map |
| **Dissolve** | Non-Additive Dissolve | **M** | No | Custom `expr` / `tblend` / geql stack | `acrossfade` | Type + “parity note” in UI |
| **Dissolve** | Dip To Black | **M** | No | `xfade=transition=fadeblack` | Dip chain (`afade` out → silence → in) | Type + audio branch in Rust |
| **Dissolve** | Dip To White | **M** | No | `xfade=transition=fadewhite` | Same as dip black | Same |
| **Dissolve** | Film Dissolve | **M–L** | No | `dissolve` + `fadegrays` / `noise` overlay | `acrossfade` or dip-like | Optional grain/curve params |
| **Dissolve** | Morph Cut | **XL** | No | Not `xfade` (optical flow / ML) | Crossfade or cut | Separate feature flag / plugin |
| **Slide** | Slide | **S** | No | `slideleft` / `slideright` / `slideup` / `slidedown` | `acrossfade` | Direction param |
| **Slide** | Push | **S** | No | `coverleft` / `coverright` / `coverup` / `coverdown` | `acrossfade` | Direction (cover vs reveal) |
| **Slide** | Split | **S** | No | `vertopen` / `vertclose` / `horzopen` / `horzclose` | `acrossfade` | Variant enum |
| **Slide** | Center Split | **M** | No | Combo / `squeezeh`+`squeezev` / custom `expr` | `acrossfade` | Variant + preview cost |
| **Slide** | Band Slide | **S** | No | `hlslice` / `hrslice` / `vuslice` / `vdslice` | `acrossfade` | Direction |
| **Slide** | Whip | **L** | No | `hlwind` / `hrwind` / … or `hblur` composite | `acrossfade` (weak parity) | Motion / blur params |
| **Wipe** | Wipe (cardinal) | **S** | No | `wipeleft` / `wiperight` / `wipeup` / `wipedown` | `acrossfade` | Direction enum |
| **Wipe** | Wipe (diagonal) | **S** | No | `wipetl` / `wipetr` / `wipebl` / `wipebr` | `acrossfade` | Direction enum |
| **Wipe** | Band Wipe | **S** | No | Same slice presets as band slide | `acrossfade` | Alias / naming in library |
| **Wipe** | Barn Doors | **S** | No | `vertopen` / `horzopen` (and close variants) | `acrossfade` | Horizontal vs vertical |
| **Wipe** | Radial Wipe | **S** | No | `xfade=transition=radial` | `acrossfade` | Optional invert (`circleclose`) |
| **Wipe** | Clock Wipe | **M** | No | `circleopen` / `circleclose` (clock ≈ iris) | `acrossfade` | Start angle / CW not in xfade |
| **Wipe** | Checker Wipe | **L** | No | Custom `expr` on `xfade` or geql mask animation | `acrossfade` | Grid size param |

**Foundation (all families):** **M** — one-time work to pass `transition_type` through export, map to FFmpeg names, extend schema, transition picker UI, and category-appropriate preview. **Cross dissolve is already end-to-end** except the wire field is ignored in Rust (hard-coded `fade`).

**Recommended phasing:** (1) plumbing + cardinal wipes + slides + dips video-only spike, (2) audio dip policy, (3) dissolve variants + barn/radial/split, (4) checker/whip/center-split custom graphs, (5) morph cut out of band.

---

## 1. Current implementation baseline

### 1.1 Data model & UI

| Layer | Location | Behavior today |
|-------|----------|----------------|
| **Timeline type** | `clipcraft/src/types.ts` | `TimelineTransition = CrossDissolveTransition` only (`type: "crossDissolve"`). |
| **Project IO** | `clipcraft/src/oseproj.ts` | `OseprojTransition.type` locked to `"crossDissolve"`. |
| **Layout** | `clipcraft/src/lib/transitions.ts` | Overlap semantics: sequence duration subtracts transition length; `exportableTransitions` requires adjacent V1 clips. |
| **Inspector** | `InspectorTransitionsTab.tsx` | Add/remove/resize cross dissolve only; no library picker. |
| **Timeline chrome** | `TimelineChrome.tsx` | Generic transition block + resize handles (type-agnostic chrome). |

### 1.2 Export payload (frontend)

`exportTimeline` in `clipcraft/src/lib/tauri.ts` builds wire objects from `exportableTransitions()`:

- `leading_clip_id`, `trailing_clip_id`, `duration_secs`
- **`transition_type` is always hard-coded `"crossDissolve"`** — does not read `t.type` (redundant today but blocks multi-type).

`clipcraft/src/lib/exportBuild.ts` only collapses V1/A1 clip lists; **it does not touch transitions** (transitions are assembled in `tauri.ts`).

`clipcraft/src/clip-schema.ts`:

```ts
export interface ExportTransitionWire {
  transition_type: "crossDissolve";
}
```

### 1.3 Export execution (Rust / FFmpeg)

`ExportTransition` in `clipcraft/src-tauri/src/ffmpeg.rs` includes `transition_type: String` (default empty), but **`merge_pair_with_xfade` does not accept it** — video always uses:

```text
[0:v][1:v]xfade=transition=fade:duration=…:offset=…[vout]
```

Audio (when present): **`acrossfade=d=…:c1=tri:c2=tri`** with `aformat` to 48 kHz stereo; missing streams padded via `anullsrc`. Same duration as video. Export loop: per-clip segments → pairwise merge when `find_export_transition` matches clip IDs (`ffmpeg.rs` ~1648–1666).

**Bundled FFmpeg reference:** system probe on dev VM is **FFmpeg 6.1** with **58 named `xfade` transitions** (indices 0–57) plus **`expr`** for custom.

### 1.4 Preview (program monitor)

No FFmpeg-backed transition preview in-app was found on this branch: playback uses standard clip/video plumbing; timeline shows a fade **block** but program output does **not** visibly blend overlapping A/B frames for dissolves in the general case (export is source of truth). Any new family multiplies preview cost (see §5).

---

## 2. Shared foundation work (before scaling families)

| Work item | Difficulty | Notes |
|-----------|------------|--------|
| **`merge_pair_with_xfade(..., transition_kind)`** | **S** | Thread `ExportTransition.transition_type`; map internal enum → FFmpeg `transition=` string. |
| **Fallback policy** | **S** | Unknown type → `fade` or fail export with clear error (prefer fail for editor trust). |
| **TS discriminated union** | **M** | Replace single alias with `{ type, …params }`; migrate `crossDissolve`; version `oseproj`. |
| **Wire schema** | **S** | Widen `ExportTransitionWire.transition_type` union + optional `params` object (direction, etc.). |
| **`tauri.ts` export mapping** | **S** | `transition_type: t.type` (+ serialize params). |
| **Inspector / library UX** | **M** | Premiere-style categorized list; keep one transition per edit point. |
| **Timeline visuals** | **S–M** | Icon/label per type on block; optional color by family. |
| **Audio planner** | **M** | Single function: given video transition family → audio filter graph (see §4). |
| **Tests** | **M** | Rust integration tests: 2-clip graphs per type; golden frame hash optional. |

Once foundation is **M** (~1 cohesive milestone), most **S** xfade presets are **configuration only**.

---

## 3. Family assessments

### 3.1 Dissolve family

#### Cross Dissolve — **S** — **Shipped**

| Aspect | Detail |
|--------|--------|
| **FFmpeg** | `transition=fade` (default crossfade). `dissolve` is a **different** preset (random/dither feel). |
| **Audio** | `acrossfade` with triangular curves — **implemented**. |
| **UI/schema** | Shipped model; export wire ignores type in Rust. |
| **Preview** | Opacity cross-blend between last frame of A and first of B is feasible in CSS/canvas — **not required for parity** with export today. |
| **Premiere parity** | Default “Cross Dissolve” ≈ FFmpeg `fade`. Good enough for offline ship. |

#### Additive Dissolve — **S**

| Aspect | Detail |
|--------|--------|
| **FFmpeg** | `transition=dissolve` (built-in preset #25). |
| **Audio** | Standard `acrossfade` (Premiere still crosses audio on dissolves). |
| **UI/schema** | New enum value `additiveDissolve` → map to `dissolve`. |
| **Preview** | Hard to match dither without shader; show simplified crossfade or static icon during scrub. |
| **Premiere parity** | “Additive” in Premiere brightens overlapping regions; FFmpeg `dissolve` is **approximate**, not identical math. Document as “best-effort.” |

#### Non-Additive Dissolve — **M**

| Aspect | Detail |
|--------|--------|
| **FFmpeg** | No single preset. Options: `xfade=transition=custom:expr=…` if expression matches; or decode both streams and **`tblend=all_mode=max`** / **`blend=all_mode=lighten`** over overlap window with timed opacity envelopes. |
| **Audio** | `acrossfade` unchanged. |
| **UI/schema** | New type; no extra params for v1 of preset. |
| **Preview** | Needs per-pixel max blend in canvas/WebGL for fidelity — **M** preview alone. |
| **Premiere parity** | Noticeably different if implemented as plain `fade`. Label “Non-additive (approx.)” unless custom graph lands. |

#### Dip To Black / Dip To White — **M**

| Aspect | Detail |
|--------|--------|
| **FFmpeg video** | `fadeblack` / `fadewhite` — presets #12 / #13. |
| **Audio** | Premiere: **fade out → hold silence → fade in**, not equal-power crossfade through overlap. Implement **`afade=t=out`** on tail of A, **`afade=t=in`** on head of B, aligned to overlap; or short mute in middle. **Requires branching** in `merge_pair_with_xfade` audio section today (always `acrossfade`). |
| **UI/schema** | `dipToBlack` / `dipToWhite`. |
| **Preview** | Single-ramp to black/white then reveal B — easy in canvas (flash) — **easier than cross dissolve preview**. |
| **Premiere parity** | Video strong; audio dip behavior must be explicitly matched (don’t use `acrossfade` alone). |

#### Film Dissolve — **M–L**

| Aspect | Detail |
|--------|--------|
| **FFmpeg** | Composite approach: base `dissolve` or `fadeslow` + optional **`noise`** / **`geq`** flicker, or `fadegrays` for desaturated mid-point. True film gate/weave is **L** (overlay assets). |
| **Audio** | Usually same as cross dissolve; optional slight level dip — **M** if emulating Premiere’s “film” audio. |
| **UI/schema** | `filmDissolve`; optional sliders (grain, softness) → **L** if exposed. |
| **Preview** | Grain needs noise texture or shader — **M**. |
| **Premiere parity** | “Film Dissolve” is look-driven; FFmpeg can suggest mood, not match plugin quality without assets. |

#### Morph Cut — **XL**

| Aspect | Detail |
|--------|--------|
| **FFmpeg** | **Not an xfade family item.** Requires face alignment, optical flow, intermediate morph frames (external ML or `minterpolate` + heuristics). Far beyond `xfade`/`acrossfade`. |
| **Audio** | Often hard cut or minimal crossfade; speech continuity is ML problem. |
| **UI/schema** | Separate product decision (GPU, model bundle, legal). |
| **Preview** | Must run same engine as export — **XL**. |
| **Premiere parity** | Adobe Sensei-only class; **do not scope** under transition enum extension. |

---

### 3.2 Slide family

Premiere **Slide** vs **Push**: Slide moves A off and B on in parallel; **Push** (FFmpeg **cover***) moves B over A. FFmpeg **reveal*** is the inverse (A moves off revealing B). Map UX labels explicitly in the name table.

#### Slide (cardinal) — **S**

| FFmpeg | `slideleft`, `slideright`, `slideup`, `slidedown` (#5–8). |
| Params | `direction: "left" \| "right" \| "up" \| "down"`. |

#### Push — **S**

| FFmpeg | `coverleft`, `coverright`, `coverup`, `coverdown` (#50–53). |

#### Split — **S**

| FFmpeg | `vertopen`, `vertclose`, `horzopen`, `horzclose` (#21–24). Premiere “Split” often symmetric from center — **open** variants match. |

#### Center Split — **M**

| FFmpeg | No dedicated preset. Candidates: `squeezeh` / `squeezev` (#41–42), or chained graphs, or custom `expr`. |
| Preview | Dual-clip translate from center — **M** in canvas. |

#### Band Slide — **S**

| FFmpeg | `hlslice`, `hrslice`, `vuslice`, `vdslice` (#31–34). Premiere band width control **not** in xfade — fixed band geometry (**parity: partial**). |

#### Whip — **L**

| FFmpeg | `hlwind`, `hrwind`, `vuwind`, `vdwind` (#46–49) or `hblur` during `xfade` window via pre-filter. Premiere whip pan is **motion blur + high velocity** — wind presets are stylized. |
| Audio | Often whoosh SFX in Premiere; not in core transition — `acrossfade` only. |
| Preview | High motion + blur — **L** without WebGL. |

**Slide family audio (default):** **`acrossfade`** for all except optional whip SFX (out of scope).

---

### 3.3 Wipe family

#### Standard wipe (cardinal + diagonal) — **S**

| FFmpeg | Cardinal: `wipeleft`…`wipedown`. Diagonal: `wipetl`, `wipetr`, `wipebl`, `wipebr`. |
| UI | Premiere supports angle — FFmpeg has **discrete set** only unless custom `expr`. **Angle wipe → M** (map to nearest cardinal or custom geql). |

#### Band Wipe — **S**

Same as band slide slice transitions; differentiate in UI taxonomy only.

#### Barn Doors — **S**

| FFmpeg | `horzopen` / `horzclose` / `vertopen` / `vertclose` — classic double-door. |

#### Radial Wipe — **S**

| FFmpeg | `radial` (#14); iris variants `circleopen` / `circleclose` (#19–20). |

#### Clock Wipe — **M**

| FFmpeg | Closest: `circleopen` with fixed center. Premiere clock wipe start angle / hand sweep **not exposed** in xfade API. |
| Workaround | Custom `expr` on `xfade` (polar angle threshold animated) — **M** Rust + validation. |

#### Checker Wipe — **L**

| FFmpeg | No preset. Build animated checker mask: **`geq`** / **`blend`** with time-varying expressions, or `xfade=transition=custom:expr=…` if maintainable. |
| Preview | Full mask animation — **L**. |
| Premiere parity | Weak unless custom mask pipeline invested. |

**Wipe family audio (default):** **`acrossfade`** under wipe (Premiere default). Optional dip unrelated.

---

## 4. Audio strategy matrix

| Video transition class | Recommended export audio | vs today |
|------------------------|---------------------------|----------|
| Cross / additive / non-additive / film dissolve | `acrossfade` (tri/tri or configurable curves) | **Same** |
| Slides / wipes / splits / radial / clock (checker) | `acrossfade` | **Same** |
| Dip to black / white | `afade` out/in + gap or `volume=0` plateau | **New branch** |
| Morph cut | Clip-dependent; often cut | **XL** |

**A1 detached / mix:** Wave-3 export already mixes A1 after V1 composite. Transition audio today only affects **embedded** clip audio in pairwise merge. Extending dips/crossfades to **detached A1** under the same edit point is **M** additional (not shown in `merge_pair_with_xfade` scope) — call out as integration risk.

---

## 5. Preview limits (RenderEdit / Tauri)

| Tier | Types | Approach | Difficulty |
|------|-------|----------|------------|
| **P0** | Cross dissolve | Two-video opacity blend in program monitor during overlap window | **M** |
| **P1** | Dips | Fade program to solid color, then show B | **S** |
| **P2** | Cardinal wipe/slide/push | CSS `clip-path` / transform on A and B with synchronized clocks | **M** per direction set |
| **P3** | Radial, barn doors, split | SVG/canvas masks | **M–L** |
| **P4** | Dissolve (dither), checker, whip, film grain | WebGL shaders or accept “export only” badge | **L** |
| **P5** | Morph cut | N/A in xfade scope | **XL** |

**Policy recommendation:** Ship **export-first** for P3+ with inspector note: “Preview approximate.” FFmpeg remains authoritative (per [`transitions.md`](./transitions.md) §8.3).

---

## 6. UI / schema extension sketch

```ts
// Illustrative — not implemented
export type TimelineTransition =
  | { type: "crossDissolve"; … }
  | { type: "dipToBlack"; … }
  | { type: "wipe"; direction: WipeDirection; … }
  | { type: "slide"; direction: SlideDirection; … };
```

- Persist in `oseproj` with **`schema` version bump** and migration: unknown types round-trip as `crossDissolve` or blocked load.
- Rust: `match transition_type.as_str()` → FFmpeg string + audio planner.
- Optional shared **`transitionParams`** JSON for angle, band width, start angle (checker grid) — only when FFmpeg supports or custom graph reads them.

**Premiere library UX:** Group by **Dissolve / Slide / Wipe** in Transitions tab; drag or “Apply at edit” on selected cut — same adjacency rules as today.

---

## 7. FFmpeg approach reference (quick map)

| Premiere-style name | FFmpeg `transition=` | Notes |
|---------------------|----------------------|--------|
| Cross dissolve | `fade` | Shipped (hard-coded) |
| Additive dissolve | `dissolve` | |
| Dip black / white | `fadeblack` / `fadewhite` | |
| Film-ish | `fadeslow`, `fadegrays` + noise | Composite |
| Slide | `slide*` | |
| Push | `cover*` | |
| Reveal (inverse push) | `reveal*` | |
| Split / barn | `vertopen/close`, `horzopen/close` | |
| Band | `hlslice`, `hrslice`, `vuslice`, `vdslice` | |
| Wipe | `wipe*`, `wipetl`… | |
| Radial / iris | `radial`, `circleopen/close` | |
| Whip (approx) | `*wind`, `hblur` | |
| Checker / arbitrary | `custom` + `expr` or geql mask | **L** |

Custom geql path (when presets fail): scale/pad both inputs to sequence size → overlap segment → **`blend`** or **`overlay`** with animated alpha mask generated via **`geq`** on `T` (timeline in transition) — higher CPU, same offset math as `xfade`.

---

## 8. Risks and dependencies

1. **`transition_type` ignored in Rust** — multi-type work is blocked until `merge_pair_with_xfade` reads wire field.
2. **Pairwise re-encode** — each new type inherits same performance profile as cross dissolve (no concat-copy across edits).
3. **Geometry** — segments must match sequence WxH/fps before `xfade` (existing `export_segment` path must already conform — verify on wave-3 for compact quality).
4. **Dip audio semantics** — mistaken `acrossfade` will fail Premiere-trained ear tests.
5. **Preview divergence** — library size × preview tier = support burden; gate types in UI by preview tier if needed.
6. **Morph cut** — track as separate research / not in xfade milestone.

---

## 9. Suggested delivery waves (difficulty-only)

| Wave | Contents | Aggregate |
|------|----------|-----------|
| **W0** | Wire `transition_type` + name map + tests | **M** |
| **W1** | All **S** video presets (slides, pushes, wipes, dips video, additive) | **M** after W0 |
| **W2** | Dip audio + inspector library shell | **M** |
| **W3** | Center split, clock wipe custom, non-additive blend | **M–L** |
| **W4** | Checker wipe, whip polish, film dissolve look | **L** |
| **—** | Morph cut | **XL** (out of band) |

---

## 10. Code references

| Concern | Path |
|---------|------|
| Pairwise xfade + acrossfade | `clipcraft/src-tauri/src/ffmpeg.rs` — `merge_pair_with_xfade` |
| Export transition struct | `clipcraft/src-tauri/src/ffmpeg.rs` — `ExportTransition` |
| Export loop | `clipcraft/src-tauri/src/ffmpeg.rs` — transition merge ~L1648+ |
| Wire payload | `clipcraft/src/lib/tauri.ts` — `transitionsWire` |
| Schema wire type | `clipcraft/src/clip-schema.ts` — `ExportTransitionWire` |
| Timeline model | `clipcraft/src/types.ts` — `CrossDissolveTransition` |
| Layout / exportable | `clipcraft/src/lib/transitions.ts` |
| Primary clip build (no transitions) | `clipcraft/src/lib/exportBuild.ts` |

---

## 11. Decision log

| Date | Decision |
|------|----------|
| 2026-12-14 | Cross dissolve treated as **shipped** on integration branch (UI + `xfade=fade` export); Rust does not yet read `transition_type`. |
| 2026-12-14 | Morph cut classified **XL** — exclude from FFmpeg xfade transition library milestone. |
| 2026-12-14 | Dips classified **M** primarily for **audio** policy, not video preset availability. |