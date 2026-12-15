# Video effects research (transform, opacity, crop, speed)

**Scope:** Research only — no implementation. Informs RenderEdit Studio’s offline Tauri + React editor from MVP through V1.20.

**Companion plans:** [`FEATURES.md`](../FEATURES.md) (what users get) · [`BUILDSET.md`](../BUILDSET.md) (build IDs and versions) · [`FFMPEG.md`](../FFMPEG.md) (bundled FFmpeg).

**Code baseline (branch `cursor/clipcraft-mvp-8a33`):** Timeline is single-track trim/slice/concat export (`clipcraft/src-tauri/src/ffmpeg.rs`). Inspector shows **Transform / Color / Video** stubs on the Edit tab; **Effects / Transitions** tabs are disabled placeholders (`InspectorPanel.tsx`).

---

## Summary

Professional NLEs treat **transform, opacity, crop, and speed** as clip-local properties with a predictable inspector UX and a clear **render order** (spatial ops → composite → time). RenderEdit Studio’s roadmap already mirrors that model in UI mockups and defers real behavior to **V1.13–V1.18** (inspector sliders, V2 compositing, speed) while keeping MVP export as **trimmed segments + FFmpeg concat**.

For a Tauri MVP, the pragmatic path is:

1. **Authoritative export:** FFmpeg `filter_complex` (and later a single-graph timeline render instead of segment+concat).
2. **Program preview:** Start with **CSS/canvas overlays** on the HTML5 `<video>` element for transform/opacity; defer pixel-perfect crop/speed preview until sequence graph exists or proxies align.
3. **GPU:** Use hardware encoders (NVENC/QSV/VideoToolbox — **B-1.20-02**) for *encode*, not for effect stacks in V1.x.
4. **Shaders / WebGL:** Optional V1.13+ preview fidelity; not required for ship if export matches inspector numbers and users accept “preview approximate until scrub pauses.”

Effect **stack order** should be modeled explicitly in the project schema (even when V1.x only exposes one built-in “Motion + Opacity + Crop” bundle) to avoid Premiere-style **speed vs. keyframe timebase** pain later.

---

## User expectations (Premiere Pro & DaVinci Resolve)

Editors trained on Premiere or Resolve expect the same **mental model** described in [`FEATURES.md`](../FEATURES.md): clip-focused controls, immediate program feedback, and export that matches what they set. Below is how the two apps handle the four “basic” effect families RenderEdit Studio plans around.

### Where controls live

| App | Primary surface | Selection context |
|-----|-----------------|-------------------|
| **Premiere Pro** | **Effect Controls** panel (clip selected on timeline). Fixed effects always present; added effects appear in a reorderable list. | Clip-level; no need to park playhead on clip to edit ([Adobe: viewing effects](https://helpx.adobe.com/premiere-pro/using/viewing-adjusting-effects-keyframes.html)). |
| **Resolve (Edit page)** | **Inspector → Video** (and Audio for linked audio). Controls grouped into collapsible sections (Transform, Cropping, Composite, Retime, etc.). | Clip-level; redesigned Inspector uses toggles per group and per-control reset ([Resolve 21 manual: Inspector](https://docs.imaster.org/davinci-resolve-21-manual/part-6-edit/ch.-44-using-the-inspector-in-the-edit-page)). |

RenderEdit Studio’s mockup aligns with Resolve’s **right-hand inspector + Edit tab sections** (transform/color/video) and Premiere’s **single inspector for the selected clip** — not a separate “Effects bin” for basics.

### Transform (position, scale, rotation)

| Parameter | Premiere (Motion — fixed effect) | Resolve (Inspector → Transform) | RenderEdit Studio target |
|-----------|----------------------------------|----------------------------------|------------------|
| Scale | **Scale** % (uniform); optional non-uniform width | **Zoom X / Y** (linkable) | **B-1.13-06** — scale slider; uniform first |
| Position | **Position** (often draggable in Program Monitor) | **Position X / Y** | Same build ID |
| Rotation | **Rotation**° around anchor | **Rotation Angle** around **Anchor Point** | Rotation + anchor (anchor can default to clip center) |
| Anchor | **Anchor Point** | **Anchor Point X / Y** | V1.13 numeric; on-canvas later |
| Direct manipulation | Drag in Program Monitor ([Motion help](https://helpx.adobe.com/premiere/desktop/add-video-effects/commonly-used-effects/apply-motion-effect.html)) | On-screen controls in timeline viewer | Post–V1.13 nice-to-have |

Premiere also documents a **Transform** *standard* effect that duplicates Motion but allows changing **effect render order** relative to other effects ([Transform effect](https://helpx.adobe.com/premiere-pro/using/video-effects-transitions.html)) — a hint that **order matters** when stacks grow.

### Opacity & blending

| App | Behavior |
|-----|----------|
| **Premiere** | **Opacity** is a **fixed** effect (listed with Motion). Blending modes available via opacity / compositing tooling. |
| **Resolve** | **Composite → Opacity** (0 = transparent, 100 = opaque). Underlying track or black shows through ([Resolve: opacity](https://ltbits.github.io/davinci-resolve-manuals/DR18/DR18-RM06-EditingEffectsAndTransitions.pdf)). |

Users expect opacity to **preview in the program monitor** and to **composite over lower tracks** once V2 exists (**B-1.16**, **B-1.13-08**). V1.16 ships full-opacity V2 only; opacity becomes critical for dissolves (**V1.14**) and PiP (**V1.17**).

### Crop

| App | Behavior |
|-----|----------|
| **Premiere** | **Crop** effect: **Left / Top / Right / Bottom** as **percentage** of frame; optional **Zoom** to fit cropped area to frame ([Crop effect](https://helpx.adobe.com/premiere-pro/using/video-effects-transitions.html)). |
| **Resolve** | **Cropping**: **Left / Right / Top / Bottom** in **pixels**; **Softness** feathers edge; **Retain Image Position** decouples crop from transform scale ([Inspector ch. 44](https://docs.imaster.org/davinci-resolve-21-manual/part-6-edit/ch.-44-using-the-inspector-in-the-edit-page)). |

**User expectation:** Crop **reveals transparency** for layers below — not a destructive re-export of source files. Crop ≠ zoom: crop hides edges; zoom reframes content ([community summary](https://videomontazher.com/en/edit/inspector-transform-crop)).

RenderEdit Studio mockup does not yet expose crop UI; recommend **percentage crop + optional zoom-to-fill** (Premiere-like) for V1.13+ inspector parity, with softness deferred.

### Speed / duration

| App | Primary UX | Advanced |
|-----|------------|----------|
| **Premiere** | **Clip → Speed/Duration…** (%); **Rate Stretch** tool (`R`); **Time Remapping** on fixed effect ([speed/duration](https://helpx.adobe.com/premiere/desktop/edit-projects/change-clip-speed/different-ways-to-change-clip-speed-and-duration.html)) | Variable speed ramps; optical flow (export/timebase) |
| **Resolve** | **Retime** controls (`R`); **Fit to Fill** edit stretches source between four edit points ([Resolve editing manual](https://ltbits.github.io/davinci-resolve-manuals/DR18/DR18-RM06-EditingEffectsAndTransitions.pdf)) | Nearest / Frame blend / **Optical Flow** retime quality |

**V1.x scope per FEATURES:** Constant **speed %** (50–200%), **fit to fill**, optional **pitch-maintained audio**, rotation on export — **not** full time remapping curves or optical flow (**out of scope** same as Lumetri/Fusion depth).

**Expectation gap to manage:** Premiere users often hit **time remapping + opacity/scale keyframes** fighting each other (keyframes tied to source time vs. remapped timeline time). Workaround: **nest** clip or reorder effects ([Adobe community](https://community.adobe.com/t5/premiere-pro-ideas/please-respect-motion-opacity-keyframes-when-time-remapping-a-clip/idi-p/13535435)). RenderEdit Studio should **define one canonical pipeline order** in software rather than leaving it ambiguous.

### Inspector UX patterns (both apps)

Shared patterns worth copying for RenderEdit Studio:

- **Clip-scoped:** Changing inspector values affects the **selected timeline clip**, not the bin original.
- **Expand/collapse** sections (Transform, Video, etc.).
- **Numeric scrub** on labels (drag value) plus sliders.
- **Reset per section** (Resolve) or default reset on effect (Premiere).
- **Keyframes** on most parameters in pro apps — RenderEdit Studio can ship **static values only** in V1.13–V1.18 and still meet “basics parity” if called out in UI (“keyframes in V2.0”).

### Stack order (how effects compose)

**Premiere (conceptual bottom → top of processing for a single clip):**

1. **Time Remapping** (changes which source frame appears at each timeline instant).
2. **Motion** (scale/position/rotation in sequence space).
3. **Opacity** (alpha for compositing).
4. **Standard effects** (order user-draggable) — e.g. Crop, color, blur.

Fixed effects cannot be reordered relative to each other; **Transform** / **Alpha Adjust** exist precisely to change order when needed.

**Resolve (Edit page Inspector groups):** Practical order for compositing is **Retime (speed) → Transform → Crop → Opacity (Composite)** when thinking about export, with transitions handled as separate timeline objects.

**Recommendation for RenderEdit Studio data model:**

```text
timeline_time → [retime: speed ratio] → [decode frame]
              → [crop in source space]
              → [transform in sequence space]
              → [opacity + blend mode]
              → [color adjust — optional]
              → mix with tracks below
```

Persist this as an ordered list in `.oseproj` even if the UI only exposes one “Video” group until the Effects tab ships (**B-1.0-07**, **V1.14**).

---

## Technical options for RenderEdit Studio (Tauri + React)

### Current architecture (V1.0)

| Layer | Today | Implication for effects |
|-------|--------|-------------------------|
| **Model** | `TimelineClip`: trim in/out only (`types.ts`) | Need `ClipVideoProperties` (transform, opacity, crop, speed) + sequence settings |
| **Preview** | `<video>` + playhead mapping to active clip | CSS `transform` + `opacity` can mock Motion/Opacity without decoding pipeline |
| **Export** | Per-clip re-encode segment → `concat` demuxer | No global `filter_complex`; no cross-clip xfade until **B-1.14-02** |

Compact quality already applies `scale='min(1280,iw)':-2` on segments — any per-clip effect graph must **compose after or instead of** preset scaling to avoid double-scaling surprises.

### Option A — FFmpeg software filters (recommended source of truth)

**Pros:** Matches offline stack; same tooling as export today; rich filters (`scale`, `crop`, `rotate`, `overlay`, `xfade`, `setpts`, `atempo`, `eq`, `transpose`) documented in [FFmpeg filters](https://www.ffmpeg.org/ffmpeg-filters.html).

**Cons:** CPU-heavy for real-time multi-layer preview; graph construction complexity; `atempo` limited to 0.5–2.0 per instance (chain for wider range).

**Representative mappings:**

| User control | FFmpeg building blocks |
|--------------|-------------------------|
| Uniform scale + position | `scale`, `pad` or `scale` with `overlay` on a sized canvas |
| Rotation | `rotate` (radians) or `transpose` for 90° steps (**B-1.18-04**) |
| Opacity on composited stack | `format=yuva420p`, `colorchannelmixer=aa=`, or overlay with alpha |
| Crop % | `crop=w:h:x:y` after computing from percentages |
| PiP / V2 | `[base][top]overlay=x:y` with per-input prep chains ([overlays guide](https://github.com/endcycles/ffmpeg-engineering-handbook/blob/main/docs/advanced/overlays.md)) |
| Constant speed 50–200% | `setpts=PTS/speed` on video; `atempo` chain on audio ([combine speed + filters](https://stackoverflow.com/questions/69579587/combine-filters-for-watermark-and-video-speed-using-ffmpeg)) |
| Cross dissolve | `xfade` + `acrossfade` on export (**B-1.14-02**) |

**Engineering direction:** Move from **segment + concat** to **one timeline render pass** (or per-span render) as soon as V2 or opacity composites appear (**B-1.16-04**). Apply `setpts` on the **final** video label after spatial filters, not on a parallel dead branch ([common pitfall](https://stackoverflow.com/questions/47951477/ffmpeg-command-using-setpts-and-atempo-options-mismatch-audio-and-video)).

### Option B — GPU / hardware decode-encode

| Use case | Fit for RenderEdit Studio V1.x |
|----------|-------------------------|
| **NVENC / QSV / VideoToolbox** final encode | **Yes** — **B-1.20-02** after filter graph produces frames |
| **hwaccel** decode (`-hwaccel cuda` etc.) | Maybe for preview proxies; portable fallback required |
| **OpenCL/CUDA/Vulkan filters in FFmpeg** | Poor cross-platform story; filter availability varies by build |

**Recommendation:** Keep effects in **software filters** for determinism across bundled FFmpeg builds ([`FFMPEG.md`](../FFMPEG.md)); add HW **encoder** selection only at the end of the graph.

### Option C — WebGL / WGSL / canvas shaders (preview)

**Pros:** Interactive scrubbing with transform/opacity at 60fps; matches React stack; can run inside Tauri webview.

**Cons:** Must duplicate FFmpeg math (rotation anchor, crop %, blend modes); HDR/wide-gamut drift; extra maintenance unless preview is explicitly “approximate.”

**Pragmatic split:**

- **V1.13:** CSS `transform` + `opacity` on program monitor video for scale/position/rotation (integer steps OK for 90° rotate).
- **V1.16+:** WebGL or OffscreenCanvas compositor when multiple layers + partial opacity matter.
- **Export remains FFmpeg** — shaders are not authoritative for V1.x.

### Option D — Rust native compositor (future)

Libraries (`ffmpeg-next`, `gstreamer`, custom `wgpu`) could unify preview + export. **Not recommended for MVP** — duplicates BUILDSET’s RS investment already committed to FFmpeg CLI orchestration.

### Persistence & undo

Per [`BUILDSET.md`](../BUILDSET.md), undo lands **V1.4** (**B-1.4-07**). Effect parameter edits must be **command objects** on the same stack as trim/slice. Project JSON (**B-1.2-01**) should version a `clip.effects` or `clip.video` block so partial releases do not break loads.

---

## Phased roadmap (MVP → V1.20)

Mapped to **workstream S9 Compositing** and inspector tasks. Status values come from BUILDSET as of 2026-12-13.

### V1.0 — MVP (no functional effects)

| Item | Build / feature | Notes |
|------|-----------------|-------|
| Effects / Transitions tabs visible, disabled | **B-1.0-07** | Sets user expectation without fake behavior ([`BUILD_ORDER.md`](../BUILD_ORDER.md) §4.3) |
| Transform / Color / Video stubs | UI mockup | Disabled sliders in `InspectorPanel` — do not imply working grade |

**Technical:** No schema change required for ship; avoid writing effect defaults into project files yet.

### V1.1 – V1.12 — Editing depth (effects-neutral)

Speed and transform are **not** blocked on source monitor or trim suite. Ensure **sequence time** vs **source time** types in the editor model so later speed/retime does not rewrite timeline math.

### V1.13 — Sequence space & live inspector sliders

| Build ID | Deliverable | Technical note |
|----------|-------------|----------------|
| **B-1.13-01** | Sequence resolution + fps | Canvas size for transform coordinates |
| **B-1.13-05** | Rotation metadata display | Distinct from user **Rotation Angle** effect |
| **B-1.13-06** | Transform sliders live | Model + CSS preview + FFmpeg on export (single-track scale/pad/rotate) |
| **B-1.13-07** | Color sliders (brightness/contrast/saturation) | `eq=` filter chain — preview approximate via CSS filters optional |
| **B-1.13-08** | Opacity + blend mode | Needs alpha pipeline; on V1 only affects fade-to-black unless V2 early |

**Crop:** Not in BUILDSET V1.13 table — add as **follow-on** (inspector pixels or %) before PiP, or fold into **B-1.17** presets.

**Milestone:** First **export WYSIWYG** for transform + basic color on **V1 single track**.

### V1.14 — Transitions & Effects tab (minimal)

| Build ID | Deliverable |
|----------|-------------|
| **B-1.14-01–04** | Cross dissolve + audio crossfade + UI tab |
| **B-1.14-02** | FFmpeg `xfade` / `acrossfade` |

**Opacity keyframing:** Not required; dissolve is **transition object**, not clip opacity automation.

### V1.15 — Titles

Text is a separate clip type; burn-in via `drawtext` / ASS (**B-1.15-03**). Transform stack on text clips should reuse same compositor path as video.

### V1.16 – V1.17 — Multi-track & PiP

| Version | Builds | Effects impact |
|---------|--------|----------------|
| **V1.16** | **B-1.16-01–04** | Track order V2 over V1; export **overlay** graph |
| **V1.17** | **B-1.17-01–03** | Presets = transform macros (corner scale/position) |

**Requirement:** Timeline render graph with **two inputs** minimum; concat demuxer insufficient.

### V1.18 — Speed & duration

| Build ID | Deliverable |
|----------|-------------|
| **B-1.18-01** | Speed % changes timeline duration |
| **B-1.18-02** | Fit to fill (four-point edit) |
| **B-1.18-03** | `setpts` + `atempo`; pitch toggle |
| **B-1.18-04** | 90/180 rotate export (`transpose` / `rotate`) |

**Preview:** Prefer **audio pitch policy** documented in UI; video preview may step frames when speed ≠ 100% until proxy pipeline exists (**B-1.20-03**).

### V1.19 – V1.20 — Range export & polish

Markers / in-out export (**B-1.19-03**) must run the **same** filter graph as full export. Proxies (**B-1.20-03**) should store **pre-scaled** media but not bake clip transform (or relink graph to full-res on export).

---

## Risks and mitigations

| Risk | Why it hurts | Mitigation |
|------|--------------|------------|
| **Preview ≠ export** | Users distrust the editor | FFmpeg owns truth; label preview “draft” until V1.16 graph; snapshot test export on golden projects |
| **Segment+concat limits** | Dissolves, V2, speed across joins | Plan timeline `filter_complex` before **B-1.14-02**; avoid concat for composited timelines |
| **Speed + spatial keyframes** | Premiere-style timebase bugs | Fixed pipeline order; speed retime on **source clock** before spatial ops; defer keyframes |
| **`atempo` range** | 50% needs 0.5; 200% needs 2.0; beyond needs chains | Document max speed; chain atempo in Rust builder |
| **Rotation cost** | `rotate` expands bounds; breaks concat segment sizes | Pad to sequence size early; re-encode merge |
| **Blend modes** | FFmpeg fewer modes than Resolve | Ship **Normal** only in V1.13–V1.16; expand later |
| **CPU thermal / laptop fans** | Full HD multi-layer software compose | Proxies; limit live preview to active clip + one overlay |
| **Bundled FFmpeg variance** | Filter availability | Pin filter set in CI; feature-detect `ffmpeg -filters` on startup |
| **Scope creep** | Optical flow, time curves, LUTs | Hold to FEATURES “out of scope for V1.x” list |

---

## References

### Product & repo

- [`docs/FEATURES.md`](../FEATURES.md) — V1.13–V1.18 effects roadmap, Premiere/Resolve parity table  
- [`docs/BUILDSET.md`](../BUILDSET.md) — **S9 Compositing**, **B-1.13-06/07/08**, **B-1.14–B-1.18**, dependency graph  
- [`docs/BUILD_ORDER.md`](../BUILD_ORDER.md) — stub inspector rules for V1.0  
- [`docs/FFMPEG.md`](../FFMPEG.md) — bundled binary resolution (**B-1.20-01**)  
- [`clipcraft/src/INTERFACES.md`](../../clipcraft/src/INTERFACES.md) — inspector stub contract  

### Adobe Premiere Pro

- [Viewing and adjusting effects and keyframes](https://helpx.adobe.com/premiere-pro/using/viewing-adjusting-effects-keyframes.html) — Effect Controls, fixed vs standard effects, reorder  
- [Apply Motion effect](https://helpx.adobe.com/premiere/desktop/add-video-effects/commonly-used-effects/apply-motion-effect.html) — position, scale, rotation  
- [Video effects and transitions](https://helpx.adobe.com/premiere-pro/using/video-effects-transitions.html) — Transform effect, Crop effect  
- [Change clip speed and duration](https://helpx.adobe.com/premiere/desktop/edit-projects/change-clip-speed/different-ways-to-change-clip-speed-and-duration.html)  
- [Time remapping vs opacity keyframes (community)](https://community.adobe.com/t5/premiere-pro-ideas/please-respect-motion-opacity-keyframes-when-time-remapping-a-clip/idi-p/13535435) — nest / ordering lessons  

### DaVinci Resolve

- [Using the Inspector in the Edit page](https://docs.imaster.org/davinci-resolve-21-manual/part-6-edit/ch.-44-using-the-inspector-in-the-edit-page) — Transform, Cropping, Dynamic Zoom  
- [DaVinci Resolve 18.5 — Editing, Effects and Transitions (PDF)](https://ltbits.github.io/davinci-resolve-manuals/DR18/DR18-RM06-EditingEffectsAndTransitions.pdf) — Opacity, Fit to Fill, retime quality  
- [Inspector transform/crop explainer](https://davinciresolveclub.com/davinci-resolve-inspector/) — Zoom vs crop user mental model  

### FFmpeg

- [FFmpeg filters documentation](https://www.ffmpeg.org/ffmpeg-filters.html) — `scale`, `crop`, `rotate`, `overlay`, `xfade`, `setpts`, `atempo`, `eq`  
- [Overlay patterns (engineering handbook)](https://github.com/endcycles/ffmpeg-engineering-handbook/blob/main/docs/advanced/overlays.md)  
- [Stacking speed + spatial filters (Stack Overflow)](https://stackoverflow.com/questions/69579587/combine-filters-for-watermark-and-video-speed-using-ffmpeg)  

---

*Last updated: 2026-12-13. Author: effects research task (`cursor/research-effects-8a33`).*