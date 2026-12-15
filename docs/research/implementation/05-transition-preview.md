# 05 — Transition program preview (dissolve & wipe prototype)

**Branch:** `cursor/implementation-research-8a33`  
**Baseline:** `origin/cursor/wave3-integration-8a33`  
**Build IDs:** `B-1.14-*` (shipped dissolve export); preview polish **post–V1.14**; pairs with **03-transitions-pack-0** for multi-type preview  
**Research:** [`TRANSITIONS_DIFFICULTY_ASSESSMENT.md`](../TRANSITIONS_DIFFICULTY_ASSESSMENT.md) T-05, [`transitions.md`](../transitions.md) §3.3 item 4

---

## 1. Problem statement

**Export** already composites adjacent V1 clips through pairwise **`xfade=transition=fade`** + **`acrossfade`** when a `crossDissolve` transition exists (`merge_pair_with_xfade` in `clipcraft/src-tauri/src/ffmpeg.rs`). Timeline layout subtracts overlap duration (`buildV1TimelineLayout` in `clipcraft/src/lib/transitions.ts`).

**Program monitor** does **not** preview the dissolve: at any playhead time only **one** V1 clip is resolved (`clipAtTimelineTime` → first matching layout block). `ProgramMonitor` renders a single base `<video>` plus optional V2 overlay — no second V1 element, no opacity crossfade during the overlap window.

Gap is visible in QA docs (`docs/DEBUG_FUNCTIONALITY_SCAN_2025-12-15.md`).

---

## 2. Program monitor compositing today

| Layer | Source | Compositing |
|-------|--------|---------------|
| **V1** | `programStack.v1` from `programStackAtTime` | One `<video>`; `clipTransformPreviewStyle` + `clipColorCssFilter` on element |
| **V2** | `programStack.v2` → `overlayContext` | Second `<video>` stacked in `.program-monitor__composition` (absolute overlay class); **no** `mix-blend-mode`; opacity always full element visibility |
| **Text** | V1/V2 text clips | DOM text overlays |
| **Audio** | V1 bed + optional A1 solo `<audio>` | Independent of video blend |

**RAF loop** (`ProgramMonitor.tsx`): advances playhead from V1 `video.currentTime` vs trim-out; fires `onClipTrimEnd` at trim end — drives **hard** clip handoff in `useEditor`, not dissolve overlap.

**Implication:** dissolve preview requires (a) **dual-clip context** during transition windows, and (b) **compositing** of two decoded streams (or canvas) on the base layer.

---

## 3. Cross dissolve preview — recommended design

### 3.1 Detect overlap window

For playhead `t`, sequence fps `fps`, transitions list:

1. Use `buildV1TimelineLayout(clips, transitions, fps)` for `blocks` and `transitionViews`.
2. For each `transitionViews` entry with `transition.type === "crossDissolve"`:
   - `half = durationSecs / 2`
   - `window = [centerTime - half, centerTime + half]`
   - If `t ∈ window`, leading clip = block `i`, trailing = block `i+1` (same indices as `exportableTransitions` adjacency).

Return `{ leading, trailing, progress }` where `progress = (t - (center - half)) / durationSecs` ∈ [0,1].

**Export alignment:** FFmpeg `xfade` offset is the start of the transition on the **concatenated** left segment; today's export planner already matches layout overlap — preview progress should use the **same** `centerTime` / `durationSecs` as timeline UI (`TimelineTransitionView`).

### 3.2 Rendering options

| Tier | Approach | Fidelity | Cost |
|------|----------|----------|------|
| **P0 (ship first)** | Two `<video>` elements, same frame box; **trailing** on top with `opacity: progress`, leading underneath | Matches `xfade=fade` perceptually; slight gamma vs YUV export | Two decoders; sync `currentTime` each frame in overlap |
| **P1** | Same + `requestAnimationFrame` driven opacity (not only CSS transition) | Smoother under shuttle speeds | Same |
| **P2** | Canvas 2D: drawImage both frames | Enables wipe masks later | More code; letterboxing parity with transform |

**Do not** use CSS `transition` on opacity for the whole dissolve — playhead scrubs must set opacity **directly** from `progress`.

### 3.3 Hook points

| File | Change |
|------|--------|
| `clipcraft/src/lib/transitions.ts` | Add `dissolvePreviewAtTime(items, transitions, t, fps)` |
| `clipcraft/src/lib/v2Track.ts` or `useEditor.ts` | Extend `programStackAtTime` return type with optional `dissolvePair` **or** parallel `programDissolveContext` memo |
| `clipcraft/src/components/layout/ProgramMonitor.tsx` | When `dissolvePair`: render two videos; only top uses opacity; disable single-video RAF trim-end handoff during overlap (use max trim-out of pair) |
| `App.tsx` | Pass dissolve context props |

**Clip handoff:** While `dissolvePair` active, `onClipTrimEnd` should not fire until trailing clip ends (or delegate to existing multi-clip program advance).

### 3.4 Audio preview

V1.14 export crossfades audio. Preview today plays **one** clip's audio. Minimal follow-up:

- Mute leading when `progress > 0.5`, trailing when `< 0.5` (cheap) **or**
- Linear crossfade volumes on both elements if both have audible tracks (harder when only one `<video>` element exists — may need Web Audio tap; defer to P2).

Document as **approximate** until Web Audio graph exists.

---

## 4. Wipe preview — `clip-path` prototype

For future `linearWipe` types (export: `xfade=transition=wipeleft|…`):

| Direction | CSS prototype (trailing clip mask) |
|-----------|-----------------------------------|
| Left | `clip-path: inset(0 ${(1-p)*100}% 0 0)` on trailing |
| Right | `clip-path: inset(0 0 0 ${(1-p)*100}%)` |
| Up / Down | swap inset axes |

**Leading** clip stays full frame underneath; **trailing** reveals over wipe boundary — analogous to FFmpeg wipe reveal.

### 4.1 Limitations vs export `xfade`

| Topic | Preview (`clip-path`) | Export (`xfade`) |
|-------|----------------------|------------------|
| **Edge softness** | Hard edge only | Some xfade modes have soft edge; wipes are typically hard |
| **Color / gamma** | RGB in browser | YUV 420 encode rounding |
| **Transform / letterbox** | `clip-path` on element box, not on transformed pixels inside | Full filter chain before xfade on segment files |
| **Dip to black** | Opacity on black `div` between clips — **wrong** if treated as wipe | `fadeblack` — middle is black, not A+B blend |
| **Iris** | Needs radial `clip-path` or SVG mask | `circleopen` etc. |
| **Audio** | See §3.4 | `acrossfade` or dip-specific |

**Rule:** Any non-dissolve type in inspector must show **Preview approximate** until golden-frame tests pass (§5).

---

## 5. "Preview approximate" chip UX

### 5.1 When to show

| Surface | Condition |
|---------|-----------|
| **Program monitor** header | Any transition selected **or** playhead inside a transition window where preview tier &lt; export tier |
| **Inspector → Transitions** | Always for non–cross-dissolve types once type picker ships; for dissolve until P0 dual-video lands, show chip: *"Export uses FFmpeg dissolve; monitor shows cut until preview ships"* |
| **Global** | Optional setting: "Show preview quality badges" (default on) |

### 5.2 Copy & semantics

- Chip label: **`Preview approximate`** (not "wrong" — avoids alarm).
- Tooltip / `aria-description`: *"Program monitor may differ from exported video for this transition. Export remains FFmpeg-accurate."*
- Dip / iris: add second sentence naming missing parity (e.g. *"Dip audio is export-only crossfade today."*).

### 5.3 Implementation sketch

```tsx
// ProgramMonitor header, beside "Program"
{previewApproximate ? (
  <span className="monitor-panel__badge monitor-panel__badge--warn" title={previewApproximateReason}>
    Preview approximate
  </span>
) : null}
```

`previewApproximate` derived from transition type catalog field `previewTier: "exact" | "approx" | "export-only"`.

### 5.4 Tests

| Test | Type |
|------|------|
| `dissolvePreviewAtTime` returns null outside window; correct `progress` at center | TS unit |
| Overlap window matches `transitionViews.centerTime ± half` | TS unit |
| Manual: scrub through dissolve with chip off after P0 | Walkthrough |

No Rust changes for preview-only work.

---

## 6. Phased delivery

| Phase | Deliverable | Agent |
|-------|-------------|-------|
| **PV-0** | Dissolve math helper + unit tests | Playback |
| **PV-1** | Dual-video opacity dissolve in `ProgramMonitor` | Playback |
| **PV-2** | Audio crossfade approx + fix trim-end during dissolve | Playback |
| **PV-3** | Wipe `clip-path` + catalog `previewTier` + chip UX | Playback + UI |
| **PV-4** | Iris canvas mask (optional) | Playback |

**Depends:** V1.14 dissolve export (done). **Soft-depends:** **03-transitions-pack-0** for multi-type enum — preview can ship dissolve-first.

---

## 7. Files reference

| Path | Role |
|------|------|
| `clipcraft/src/components/layout/ProgramMonitor.tsx` | Compositor |
| `clipcraft/src/lib/v2Track.ts` | `programStackAtTime` |
| `clipcraft/src/lib/time.ts` | `clipAtTimelineTime` (single-clip) |
| `clipcraft/src/lib/transitions.ts` | Layout + overlap math |
| `clipcraft/src-tauri/src/ffmpeg.rs` | `merge_pair_with_xfade` (export truth) |