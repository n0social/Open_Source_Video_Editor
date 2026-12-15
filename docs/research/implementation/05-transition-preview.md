# 05 — Transition preview (Program monitor compositing)

**Branch:** `cursor/implementation-research-8a33`  
**Depends on:** [03-transitions-pack-0.md](./03-transitions-pack-0.md) (export `xfade` routing) · [04-transitions-pack-1.md](./04-transitions-pack-1.md) (timeline types)  
**Research:** [`TRANSITIONS_DIFFICULTY_ASSESSMENT.md`](../TRANSITIONS_DIFFICULTY_ASSESSMENT.md) **T-05** · [`transitions.md`](../transitions.md)  
**Owner:** Agent-Playback / Agent-Transitions

Program monitor today shows **one** V1 `<video>` at a time. Export merges **two** overlapped segments with `xfade`. This doc plans preview parity for cross dissolve (phase 1) and wipe/dip/iris approximations (phase 2).

---

## 1. Current behavior (gap)

### 1.1 Single-clip program stack

| Piece | Path | Behavior |
|-------|------|----------|
| Stack resolver | `clipcraft/src/lib/v2Track.ts` → `programStackAtTime` | Picks **one** V1 hit + optional V2 overlay |
| Time → clip | `clipcraft/src/lib/time.ts` → `clipAtTimelineTime` | Uses `buildV1TimelineLayout` blocks; returns **first** block containing `time` |
| Layout | `clipcraft/src/lib/transitions.ts` → `buildV1TimelineLayout` | Trailing clip starts earlier by **full** transition duration (overlap exists on timeline) |
| Monitor | `clipcraft/src/components/layout/ProgramMonitor.tsx` | One base `videoRef`; color + transform CSS only |
| Playback RAF | Same file | Advances playhead from **active** clip’s `video.currentTime` |

**Gap:** During the overlap window (last `durationSecs` of outgoing clip / first `durationSecs` of incoming), layout **double-books** timeline space, but `clipAtTimelineTime` still resolves to **one** clip (whichever block wins the `for` loop — typically outgoing until its block ends). There is **no** second decoded layer, **no** opacity crossfade, and **no** wipe mask.

### 1.2 Export truth

| Piece | Path | Behavior |
|-------|------|----------|
| Merge | `clipcraft/src-tauri/src/ffmpeg.rs` → `merge_pair_with_xfade` | Two segment files → `xfade=transition=fade` (+ `acrossfade` audio) |
| Type routing | Pack 0 **`transition_type_to_xfade_name`** | Wipe/dip/iris keywords (see **03**) |

**Product rule:** Export remains authoritative. Preview shows an **approximate** chip when visual or audio policy diverges.

---

## 2. Goals & non-goals

| In scope | Out of scope (defer) |
|----------|----------------------|
| Cross dissolve opacity blend between **outgoing + incoming** V1 clips during overlap | Frame-accurate FFmpeg `xfade` curve in WebView |
| Scrub/playhead-driven progress `p ∈ [0,1]` over overlap | V2-track cut transitions (**L** in assessment) |
| Wipe **prototype** via animated `clip-path` on incoming layer | Push/slide with separate background plates |
| Dip-to-black **brightness** dip on both layers | Stochastic Dissolve mode |
| Status chip + inspector hint copy | Full canvas/WebGL compositor (optional phase 3) |
| Audio preview unchanged (linked bed follows active clip) | `acrossfade` preview in real time |

---

## 3. Architecture — dual-layer transition window

### 3.1 Resolver extension

Add **`transitionPreviewAtTime`** (suggested module: `clipcraft/src/lib/transitionPreview.ts`):

```ts
export type TransitionPreview =
  | { mode: "single"; hit: ProgramClipHit }
  | {
      mode: "blend";
      outgoing: ProgramClipHit;
      incoming: ProgramClipHit;
      transition: TimelineTransition;
      progress: number; // 0 = outgoing only, 1 = incoming only
    };

export type ProgramClipHit = {
  clip: TimelineClip;
  timelineOffset: number;
  sourceTime: number;
};
```

**Algorithm (V1 adjacent cuts only):**

1. Build `transitionViews` from `buildV1TimelineLayout` (same as timeline chrome).
2. For playhead `t`, find transition view where  
   `|t - centerTime| ≤ durationSecs / 2` (or incoming overlap region: `[trailingStart, trailingStart + dur]`).
3. If none → delegate to existing `clipAtTimelineTime` (**single** mode).
4. If hit → compute `progress = (t - overlapStart) / durationSecs` clamped; map to outgoing/incoming clip ids from `transition.leadingClipId` / `trailingClipId`.
5. Source times: outgoing at tail offset; incoming at head offset (mirror export overlap trim math in `exportBuild.ts` / segment planner).

Wire in `useEditor.ts` where `programStack` is built — pass `transitionPreview` to `App.tsx` → `ProgramMonitor`.

### 3.2 ProgramMonitor DOM

During **`mode: "blend"`**:

```text
program-monitor__composition
├── video.program-monitor__video--outgoing   (z-index 1, opacity 1-p or type-specific)
├── video.program-monitor__video--incoming   (z-index 2, opacity p or clip-path)
└── optional program-monitor__transition-badge
```

Both videos sync `currentTime` on playhead change (large delta threshold like today’s 0.15s). Mute incoming/outgoing per audio policy (V1 linked audio still from **outgoing** until `p > 0.5` — document as approximate).

**CSS cross dissolve (phase 1):**

```css
.outgoing { opacity: calc(1 - var(--td-progress)); }
.incoming { opacity: var(--td-progress); }
```

Use **linear** opacity first; optional ease curve matching `xfade` default later (chip still “approximate”).

### 3.3 Wipe prototype (phase 2)

Map `transition.type` → CSS `clip-path` on **incoming** layer (export uses `xfade=wipe*`):

| Type | Incoming clip-path (progress `p`) |
|------|-------------------------------------|
| `wipeLeft` | `inset(0 ${(1-p)*100}% 0 0)` |
| `wipeRight` | `inset(0 0 0 ${(1-p)*100}%)` |
| `wipeUp` | `inset(${(1-p)*100}% 0 0 0)` |
| `wipeDown` | `inset(0 0 ${(1-p)*100}% 0)` |

Outgoing stays full frame underneath. **Not** identical to FFmpeg wipe easing; show chip.

### 3.4 Dip to black (phase 2)

On **both** layers, apply `filter: brightness(B)` with `B = 1 - dipAmount * sin(π * p)` (tune). Video xfade uses `fadeblack`; audio export uses `afade` chains (**03**) — preview does not simulate dip audio.

### 3.5 Iris (phase 2.5 — defer or export-only chip)

`circleopen` needs radial mask (`clip-path: circle(...)` or canvas). Mark **preview tier: low** in inspector; ship export-first if schedule tight.

---

## 4. UX — “Preview approximate” chip

| Surface | Copy / behavior |
|---------|------------------|
| Program monitor | Small badge `Preview approximate` when `transitionPreview.mode === "blend"` and type ≠ `crossDissolve` **or** always for v1 dissolve until golden-frame signed off |
| Inspector transitions tab | Footnote: *Export uses FFmpeg xfade; program monitor uses CSS overlap.* |
| Pack 1 types | Per-type tooltip from table in **04** |

Reuse pattern from **02** (`clipEffectsPreview`) and **06** (blend export gap) — central helper `transitionPreviewTier(type) -> "full" | "approx" | "export-only"`.

---

## 5. Interaction with effects / color / transform

Apply existing preview pipelines **per layer**:

| Pipeline | Path | Apply to |
|----------|------|----------|
| Transform | `clipTransformPreviewStyle` | Each video node |
| Color | `clipColorCssFilter` | Each video node |
| Effects (FX+) | `clipEffectsPreview.ts` (future) | Each video node |

**Order:** same as single-clip — transform on element, color/effects via `filter`. Effects stack disclaimer stacks with transition chip.

---

## 6. Performance & edge cases

| Case | Handling |
|------|----------|
| Decode two streams while playing | Acceptable for 1080p; cap to one transition at a time (V1 cuts only) |
| Clip boundary trim | Respect `trimIn`/`trimOut` on source times |
| Speed / maintain pitch | Use `playbackRate` on both elements |
| Gap on timeline | No transition preview (no adjacent pair) |
| Scrub while paused | Set both `currentTime` without play() |
| Selected transition only | Optional: highlight overlap region on timeline (not required for v1) |

---

## 7. Tests

| Layer | Test |
|-------|------|
| Unit TS | `transitionPreviewAtTime` progress at overlap start/mid/end; no transition → single mode |
| Unit TS | Wipe progress maps to clip-path string |
| Manual smoke | Add cross dissolve, scrub through overlap, verify two layers visible |
| Manual smoke | Export same edit — visual compare (still frames) |
| Regression | Program playback across cut without transition unchanged |

No FFmpeg in FE tests.

---

## 8. Phased PRs

| PR | Scope |
|----|-------|
| **TP-1** | `transitionPreview.ts` + dual video in `ProgramMonitor` + cross dissolve opacity |
| **TP-2** | Wipe clip-path + dip brightness + badge UX |
| **TP-3** | Optional iris; tighten dissolve curve if golden-frame allows removing chip |

**Blockers:** Pack 1 transition **types** on timeline (**04**) for TP-2; Pack 0 export routing (**03**) for user trust copy referencing export types.

---

## 9. File checklist

| Path | Change |
|------|--------|
| `clipcraft/src/lib/transitionPreview.ts` | **New** resolver + progress |
| `clipcraft/src/hooks/useEditor.ts` | Expose preview context |
| `clipcraft/src/App.tsx` | Pass props to monitor |
| `clipcraft/src/components/layout/ProgramMonitor.tsx` | Dual layer + CSS vars |
| `clipcraft/src/App.css` | Outgoing/incoming layout, badge |
| `clipcraft/src/components/inspector/InspectorTransitionsTab.tsx` | Disclaimer |
| `docs/research/TRANSITIONS_DIFFICULTY_ASSESSMENT.md` | T-05 status when shipped |