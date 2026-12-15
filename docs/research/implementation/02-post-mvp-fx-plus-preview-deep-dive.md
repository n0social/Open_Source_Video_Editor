# 02b — FX stack program preview (render filters on pixels)

**Branch:** `cursor/fx-preview-research-8a33`  
**Parent brief:** [`02-post-mvp-fx-plus.md`](./02-post-mvp-fx-plus.md) (catalog + sharpen/vignette export)  
**Baseline code:** `cursor/clipcraft-mvp-8a33` / `cursor/effects-pack1-8a33`  
**Owner:** Agent-Effects + Agent-Playback  
**Sky ask:** Program preview must operate on **pixels of the image** via a **render-filter path** analogous to color grading (`clipColorCssFilter` / `ClipColorSection`), **not** export-only chips for the whole stack.

---

## Executive summary

Pack 1 effects (`gblur`, `noise`, `pixelize`, `posterize`, `crop`) already run in FFmpeg **after** transform, opacity, and color (`segment_video_filter_chain` → `clip_effects_filter_fragment`). The program monitor today applies **transform + opacity** (`clipTransformPreviewStyle`) and **color** (`clipColorCssFilter`) on the `<video>` node only — **no** `clipEffectsPreview.ts` exists.

**Recommendation:** Ship preview in **three tiers**, mirroring export order where cheap:

| Tier | Technique | Effects | Target parity |
|------|-----------|---------|----------------|
| **A — CSS render filters** | `filter`, `clip-path`, wrapper scale trick, vignette overlay div | blur, crop, mosaic (approx), sharpen (mild), vignette | ~60–85% visual match for authoring |
| **B — Canvas 2D (paused / scrub)** | `drawImage(video)` + quantize / noise / convolve | posterize, noise, better mosaic/sharpen | ~75–90% when paused; export-only while playing |
| **C — WebGL pass stack** | One fullscreen quad per enabled effect, same order as Rust | Full Pack 1+2 + future | ~90–98%; post-MVP unless CSS proves insufficient |

**MVP implementation phase (FX+-02):** Tier A only + per-row `previewTier` chips; posterize/noise default **export-only** until Tier B hook exists.

---

## 1. Current code (verified)

### 1.1 Program monitor composition

| Concern | Module | Applied where |
|---------|--------|----------------|
| Decode + playhead | `ProgramMonitor.tsx` | `<video ref={videoRef}>` (+ overlay twin for V2) |
| Transform + opacity | `clipTransformPreviewStyle(transform, video)` | Inline `style` on `<video>`: `transform`, `transformOrigin`, `opacity` |
| Color | `clipColorCssFilter(clip.color)` | Same node: `filter: …` when non-neutral |
| Effects stack | — | **Not wired** |

Relevant excerpt — base layer only applies color on the video style object; overlay duplicates the pattern:

```259:312:clipcraft/src/components/layout/ProgramMonitor.tsx
  const colorFilter =
    context && isTimelineClip(context.clip)
      ? clipColorCssFilter(context.clip.color)
      : undefined;
  // ...
  const transformStyle = clipVideo
    ? clipTransformPreviewStyle(clipVideo.transform, clipVideo.video)
    : undefined;
  // ...
                <video
                  ref={videoRef}
                  className={`program-monitor__video program-monitor__video--${programFit}`}
                  playsInline
                  style={{
                    ...transformStyle,
                    ...(colorFilter ? { filter: colorFilter } : {}),
                  }}
                />
```

**Layout:** `program-monitor__frame` → `program-monitor__composition` (relative grid, `overflow: hidden`) → video(s). V2 overlay is `position: absolute; inset: 0` (`App.css`). Text overlays sit above video.

### 1.2 Color preview vs export (pattern to copy)

| Layer | Preview (`clipColorPreview.ts`) | Export (`ffmpeg.rs` → `clip_color_filter_fragment`) |
|-------|-----------------------------------|------------------------------------------------------|
| Exposure / contrast / saturation | `brightness`, `contrast`, `saturate` CSS | `eq=` with matching neutral constants |
| Temperature | `sepia` (warm) / `hue-rotate` (cool) | `colorbalance` RGB shifts |

Color is **explicitly approximate** in `ClipColorSection` copy (“preview is approximate”). Effects should reuse the same **honest labeling** + `previewTier` per kind.

### 1.3 Effects stack UI (no preview hook)

| Piece | Path | Notes |
|-------|------|-------|
| Stack | `InspectorEffectsStack.tsx` | Reorderable rows; params from catalog; hint says export runs after transform & color |
| Catalog | `effectCatalog.ts` | Pack 1 kinds + param defs |
| Normalize | `clipEffects.ts` | Clamp params, badge helpers |
| Stub preview module | **missing** | Roadmap name: `clipEffectsPreview.ts` |

### 1.4 Export order (source of truth)

`segment_video_filter_chain` (`ffmpeg.rs`):

```text
speed (atempo on video branch where applicable)
  → transform (rotate, scale, pad to sequence WxH)
  → opacity (yuva colorchannelmixer)
  → color (colorbalance + eq)
  → effects[]  (comma-joined stack order, enabled only)
```

Inside `clip_effects_filter_fragment`, each enabled effect maps via `single_effect_filter_fragment`:

| kind | FFmpeg fragment |
|------|-----------------|
| `gblur` | `gblur=sigma=N` |
| `noise` | `noise=alls=N:allf=t+u` (temporal) |
| `pixelize` | `scale=iw/n:ih/n`, `scale=n*iw:n*ih:flags=neighbor` |
| `posterize` | `geq` floor quantize per channel |
| `crop` | `crop=w:h:x:y` from percent insets |

**PiP / V2:** `overlay_segment_video_filter_chain` may skip full V1 pad path but still applies opacity → color → **same** `clip_effects_filter_fragment` after transform branch.

**Schema doc** (`CLIP_SCHEMA.md`) lists the same order; preview must match **post-color, pre-xfade** semantics on the **flattened clip pixels**, not transition compositing.

---

## 2. Architecture options

### 2.1 Tier A — CSS-only (recommended MVP)

**Model:** Treat the program monitor like today’s color path: pure functions → React `style` on the clip layer.

**Composition target (recommended refactor):** Introduce `program-monitor__clip-layer` wrapper per video:

```text
program-monitor__composition
  └── div.clip-layer (transform + opacity — export transform/opacity stage)
        └── video (object-fit; clip-path crop; filter = color ⊕ fx CSS)
        └── optional div.clip-layer__vignette (pointer-events: none)
```

**Why split wrapper vs video?**

- Export applies **transform on sequence canvas**, then **crop on pixel dimensions** of that result. Putting `clip-path` on the video while transform sits on a parent reduces double-scaling bugs when user both scales clip and crops edges.
- `filter` on `<video>` is GPU-composited in Chromium/WebView (Tauri); keeps playback decoupled from CPU canvas loops.

**Filter merge:** Single `filter` string: `[color parts] [effect parts]` in export order among pixel filters (color then stack order for blur/sharpen). Vignette and mosaic may escape to sibling nodes (see table below).

### 2.2 Tier B — Canvas 2D (scrub / paused)

**When:** Kinds with no faithful CSS (`posterize`, `noise`; optional sharpen/mosaic refinement).

**Pipeline:**

1. `useProgramFxCanvas(videoRef, effects, { paused, debouncedParams })`
2. On `requestVideoFrameCallback` or rAF while **paused**, `ctx.drawImage(video, 0, 0, w, h)`
3. `ImageData` quantize (posterize), `getImageData` noise injection, or small convolve (sharpen)
4. Display canvas sized to clip-layer; hide raw `<video>` (`opacity: 0`) while preview active

**OffscreenCanvas:** Use when available for convolve/blur passes without blocking main thread layout; fallback to visible canvas.

**Playback policy:** While `isPlaying`, fall back to Tier A approximations or **freeze last canvas frame** + “Preview approximate while playing” chip — full per-frame canvas on 1080p @ 30fps is not viable on low-end laptops.

### 2.3 Tier C — WebGL shader stack

**When:** Tier B still misses parity (stacked blur+crop+posterize, Pack 2 motion filters), or product requires WYSIWYG at play speed.

**Design:** Mirror `clip_effects_filter_fragment` order as a `EffectPass[]` (each pass: fullscreen triangle + fragment shader). Uniforms driven from same `normalizeEffectParams` as export.

**Costs:** Shader maintenance per kind, WebView GL limits, color space/HDR drift, test burden. Defer until Pack 2 or explicit quality gate.

### 2.4 SVG filters

`filter: url(#fx)` with `feGaussianBlur`, `feConvolveMatrix`, `feTurbulence` can sharpen/blur/noise. **Downsides:** `foreignObject` + video historically flaky; concatenation order hard to read; WebKit behavior differs from CSS `filter`. **Verdict:** Fallback behind CSS for blur/sharpen only if a browser quirk blocks `filter: blur()` on video; not primary path.

---

## 3. Per-effect mapping (Pack 1 + FX+ sharpen/vignette)

Parity % = subjective authoring usefulness vs export still frame on reference clip (1080p ProRes/H.264), not bit-exact.

| kind | FFmpeg | Preview technique | Parity % | Tier | Notes |
|------|--------|-------------------|----------|------|-------|
| `gblur` | `gblur=sigma=σ` | `filter: blur(Npx)` where `N = σ * k * (displayW / sequenceW)`; tune `k ≈ 2.5` on golden still | **70–80%** | A | CSS blur is Gaussian-ish but **linear-light / edge behavior** differs; cap `N` at ~48px at UI scale |
| `noise` | `noise=alls=S:allf=t+u` | Tier A: **omit** or static film-grain PNG overlay at low opacity; Tier B: per-frame RNG on luma | **25%** / **65%** | A / B | Temporal FFmpeg noise **cannot** match CSS; export-only chip unless paused canvas |
| `pixelize` | dual `scale` neighbor | Wrapper: `transform: scale(1/B)` on video + `width/height * B` + `image-rendering: pixelated` + parent `overflow: hidden` + scale back; `B = blockSize * (displayW/sequenceW)` | **75–85%** | A | Block size is in **output pixels** on export; must scale by monitor size |
| `posterize` | `geq` floor | Tier B: `levels` → step `q = 256/levels`, quantize RGB in ImageData; Tier A: weak `contrast()` hack | **15%** / **85%** | A / B | Mark **export-only** in Tier A |
| `crop` | `crop=…% insets` | `clip-path: inset(T% R% B% L%)` on video (after fit box established) | **80–90%** | A | See §6 risks with transform |
| `sharpen` (FX+) | `unsharp=luma_amount=A` | Tier A: `contrast(1 + 0.08*A)` mild; Tier B: 3×3 unsharp kernel on luma | **40%** / **80%** | A / B | Halos on high-contrast edges; keep amount defaults mild |
| `vignette` (FX+) | `vignette=…` | Absolutely positioned overlay on clip-layer: `radial-gradient(ellipse at center, transparent 40%, rgba(0,0,0,α) 100%)`; map strength → α | **70–80%** | A | FFmpeg uses different falloff; tune with one LUT still |

**Stack order in preview:** Walk `normalizeClipEffects(clip.effects)` in array order; for each enabled row append CSS filter tokens **or** register canvas/WebGL pass — same as `clip_effects_filter_fragment` join order.

---

## 4. Performance (1080p program monitor)

### 4.1 Display scale

The monitor rarely paints true 1920×1080; `program-monitor__frame` shrinks with panel width. **Blur and mosaic params must scale with `clientWidth / sequenceWidth`** so sliders feel consistent with export.

### 4.2 CSS `filter` on video

| Scenario | Expectation |
|----------|-------------|
| 1080p sequence in ~960px-wide panel, 1× `blur(12px)`, color stack | Usually **&lt; 1ms** GPU compositor on Chromium; acceptable during scrub |
| 5 stacked blurs/sharpens | Diminishing returns; **merge successive blurs** into one equivalent `blur(sqrt(sum σ²))` for preview-only |
| 4K sequence + fit + heavy blur | May drop frames while playing — detect `sequenceWidth > 1920` and cap blur |

### 4.3 When to debounce

| Input | Debounce | Rationale |
|-------|----------|-----------|
| Effect slider `onChange` (CSS tier) | **0 ms** (direct) | GPU handles; React batching enough |
| Canvas posterize/noise while dragging | **50–100 ms** after last input | Avoid ImageData work on every mousemove |
| `useProgramFxCanvas` dimension read | **ResizeObserver** coalesced | Reflow on panel resize only |
| Playing + Tier B | **Disable** canvas updates | Show chip + Tier A or last frame |

### 4.4 Playing vs paused

Mirror color grading UX: sliders work while paused; during play, **still apply CSS** (cheap) but skip canvas recomputation. Optional future: throttle CSS blur updates to 15fps while playing.

---

## 5. Implementation phases

### Phase 0 — Plumbing (FX+-02a)

- Add `clipcraft/src/lib/clipEffectsPreview.ts`:
  - `clipEffectsPreviewStyle(effects, ctx)` → `{ layerStyle, videoStyle, vignetteStyle?, previewMeta }`
  - `mergeProgramCssFilter(colorFilter, effectsFilter)`
  - `effectPreviewTier(kind): 'full' | 'approx' | 'export-only'`
- Unit tests: neutral stack → undefined; single gblur → blur token; disabled skipped; order preserved.

### Phase 1 — MVP Tier A (FX+-02b)

| Effect | Deliverable |
|--------|-------------|
| `crop` | `clip-path: inset(...)` |
| `gblur` | CSS `blur()` with scaled σ |
| `pixelize` | Wrapper scale trick + `image-rendering: pixelated` |
| `sharpen` / `vignette` | After FX+-01 export kinds land in catalog |
| `noise` / `posterize` | Export-only badge + inspector hint |

Wire `ProgramMonitor.tsx` base + overlay paths; add `InspectorEffectsStack` footnote when any `export-only` effect enabled.

### Phase 2 — Tier B paused canvas (FX+-03)

- Hook `requestVideoFrameCallback` when `!isPlaying` && stack needs Tier B
- Posterize + noise
- Optional sharpen kernel

### Phase 3 — WebGL (research / Pack 2)

- Shared compositor with transition preview if dual-layer graph grows (`05-transition-preview.md`)

---

## 6. Code touch list

| Area | Files | Change |
|------|-------|--------|
| Preview API | **new** `clipcraft/src/lib/clipEffectsPreview.ts` | Builders + tier metadata |
| Color merge | `clipcraft/src/lib/clipColorPreview.ts` | Optional `composeClipPixelFilter(color, effects)` re-export |
| Monitor | `clipcraft/src/components/layout/ProgramMonitor.tsx` | Clip-layer wrapper; merge filters; vignette overlay |
| Styles | `clipcraft/src/App.css` | `.clip-layer`, `.clip-layer__vignette`, mosaic wrapper |
| Inspector | `InspectorEffectsStack.tsx` | Per-row preview tier chip; stack footer copy |
| Tests | `clipcraft/src/lib/clipEffectsPreview.test.ts` (optional) | Pure string/style tests |
| Export reference | `clipcraft/src-tauri/src/ffmpeg.rs` | No change for preview PR; golden tests stay source of truth |
| Docs | `CLIP_SCHEMA.md`, `02-post-mvp-fx-plus.md` | Link here; preview order bullet |

**Hooks (suggested):**

```ts
// clipcraft/src/hooks/useProgramClipPreview.ts
export function useProgramClipPreview(
  clip: TimelineClip | undefined,
  sequence: { width: number; height: number },
  frameEl: RefObject<HTMLElement | null>,
): ClipProgramPreviewStyles;
```

Resolves `displayScale` from `frameEl`, calls `withClipVideoDefaults`, returns merged styles for monitor.

---

## 7. Risks and mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| **Crop + transform interaction** | Export crops **post-pad** frame; CSS crop on fitted video crops **source** before letterbox math | Wrapper transform on sequence box; crop inset on inner video; document that extreme scale+crop may diverge |
| **Stacked `filter` limits** | Safari/WebKit chokes on long chains | Merge blurs; move vignette to overlay; test Tauri webview matrix |
| **Color × blur order** | CSS applies one combined filter — order matches export (color then fx) if concatenated left-to-right | `mergeProgramCssFilter` documents token order |
| **Mosaic + blur order** | Mosaic after blur in stack shouldn't use blur on already blocky CSS | Apply mosaic wrapper **outside** filtered video per stack simulation (split passes — approx) |
| **Opacity semantics** | Export opacity before color; preview opacity on transform layer | Keep current `clipTransformPreviewStyle`; don't move opacity into filter |
| **PiP duplicate path** | Overlay clip ignores V1 pad | Mirror same preview helper on overlay video |
| **User trust** | posterize/noise unlike export | `export-only` / `approx` chips; FEATURES checklist |
| **Perf** | Canvas while playing | Hard gate Tier B on `!isPlaying` |

---

## 8. Relation to other research

| Doc | Interaction |
|-----|-------------|
| [`02-post-mvp-fx-plus.md`](./02-post-mvp-fx-plus.md) | Sharpen/vignette export + high-level CSS table |
| [`05-transition-preview.md`](./05-transition-preview.md) | Transitions = dual-layer compositor; effects stay per-layer |
| [`06-blend-modes-export.md`](./06-blend-modes-export.md) | Blend modes lack CSS preview; same tier pattern |
| [`../EFFECTS_DIFFICULTY_ASSESSMENT.md`](../EFFECTS_DIFFICULTY_ASSESSMENT.md) | Pack 1 difficulty + FFmpeg names |

---

## 9. Acceptance checklist (FX+-02)

- [ ] Enabled `gblur` visible on program monitor within ~1 slider drag of export still
- [ ] `crop` inset visibly trims picture; export matches on square test pattern
- [ ] Mosaic blocks scale when resizing inspector / monitor width
- [ ] Disabled effects contribute nothing
- [ ] Stack order: blur then crop in UI matches export fragment order
- [ ] `posterize` / `noise` show export-only hint without false preview
- [ ] Overlay (V2) clip effects preview matches base path
- [ ] No regression to color-only `filter` when effects array empty

---

## 10. References (code index)

| Symbol | Location |
|--------|----------|
| `clipColorCssFilter` | `clipcraft/src/lib/clipColorPreview.ts` |
| `clipTransformPreviewStyle` | `clipcraft/src/lib/clipTransformPreview.ts` |
| `clip_effects_filter_fragment` | `clipcraft/src-tauri/src/ffmpeg.rs` |
| `PACK1_EFFECT_CATALOG` | `clipcraft/src/lib/effectCatalog.ts` |
| `InspectorEffectsStack` | `clipcraft/src/components/inspector/InspectorEffectsStack.tsx` |