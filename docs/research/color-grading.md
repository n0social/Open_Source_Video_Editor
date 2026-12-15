# Color grading research (RenderEdit Studio)

**Branch context:** `cursor/research-color-grading-8a33` · base `cursor/clipcraft-mvp-8a33`  
**Status:** Research — not a shipping spec. Informs inspector UI, clip model, preview, and FFmpeg export.  
**Related build IDs:** [B-1.13-07](../BUILDSET.md) (inspector Color sliders + RS color filter), [B-1.20-01](../FFMPEG.md) (bundled FFmpeg), post–V1.20 LUT backlog in [BUILDSET](../BUILDSET.md).

---

## 1. Goal

RenderEdit Studio is a **simple offline NLE**, not a Resolve replacement. Users should fix exposure, contrast, saturation, and white balance on a clip without learning a separate “Color page.” Professional tools (wheels, curves, scopes, LUT libraries) set expectations we can **name and defer**, while shipping a **small, honest MVP** that round-trips through export.

Out of scope for V1.x (per [FEATURES.md](../FEATURES.md)): Lumetri/Fairlight depth, dedicated color workspace, scopes, node graphs, HDR grading.

---

## 2. Basic grading vs DaVinci Resolve “Color” page

| Aspect | **Basic inspector grading (RenderEdit Studio target)** | **Resolve Color page** |
|--------|--------------------------------------------------|-------------------------|
| **Workflow** | Same Edit tab as trim/transform; one clip at a time | Separate page; gallery + viewer + node graph |
| **Controls** | Sliders: exposure, contrast, saturation, temperature | Lift/Gamma/Gain wheels, RGB curves, qualifiers, windows, HDR wheels |
| **Preview** | Program monitor (ideally WYSIWYG with export) | Full-screen viewer + scopes + highlight clipping |
| **Scope** | Per-clip, no keyframes in MVP | Keyframes, versions, group grades, shared LUTs |
| **Audience** | “Make this clip look less flat / fix WB” | Colorists finishing for deliverables |

Resolve’s Color page is a **grading environment**: node-based pipeline, parallel still and video processing, and **legal/safe monitoring** via waveform, vectorscope, and histogram. RenderEdit Studio should **borrow layout grammar** from Resolve (inspector on the right, program monitor center) but **not** a multi-page color workflow until (if ever) V2+ pro features are explicitly in scope.

Premiere’s **Lumetri** sits in the middle: one panel with Basic / Curves / Color Wheels / HSL — still more than we need for V1.13.

---

## 3. Wheels, curves, and LUTs (reference vocabulary)

These appear in the mockup only as future affordances (“Color Grade: None”). They are useful for docs, support, and V2 planning.

### 3.1 Color wheels (Lift / Gamma / Gain)

Three wheels adjust **shadows**, **midtones**, and **highlights** separately in hue/saturation/luminance. Combined with a **offset** or **contrast** control they define most “look” grading in Resolve and Lumetri.

- **FFmpeg:** No single “three wheels” filter. Approximations use `colorbalance` (shadows/midtones/highlights RGB shifts), `eq`, and `colorlevels` chained together; tuning is tedious and not UI-friendly.
- **RenderEdit Studio:** Do not ship wheels in V1.13. Mention in tooltip on disabled “Color Grade” that presets/LUTs are post–V1.20.

### 3.2 Curves

Master and per-channel curves remap input luminance/color to output. Essential for **contrast with protected shadows** and hue vs luma edits.

- **FFmpeg:** `curves` filter supports preset and custom points; viable for **export** but awkward to edit without a custom canvas UI.
- **RenderEdit Studio:** V2+ unless we only ship a few baked presets (e.g. “S-curve mild”) as part of a LUT.

### 3.3 LUTs (Look-Up Tables)

A **3D LUT** (often `.cube`) maps input RGB to output RGB in one pass. Standard on set/post for creative looks and log-to-display transforms.

- **FFmpeg:** `lut3d=file.cube` (and `haldclut` for PNG Hald CLUTs). Works on export; file must ship with project or live in user library.
- **RenderEdit Studio:** Explicitly **after V1.20** in [BUILDSET](../BUILDSET.md) / [FEATURES.md](../FEATURES.md). MVP keeps **“Color Grade: None”** disabled or hidden until LUT import exists.

---

## 4. Inspector Color stubs in the mockup

Approved UI reference: [mockup-source.html](../images/mockup-source.html) and live shell stubs in `clipcraft/src/components/layout/InspectorPanel.tsx`.

### 4.1 Mockup (`docs/images/mockup-source.html`)

Under **Color**:

- **Color Grade** — `<select>` with single option `None`
- **Brightness** — slider, display `100%`
- **Contrast** — slider, `100%`
- **Saturation** — slider, `100%`

Transform and Video sections sit above/below (scale, position, rotation; blend mode, opacity). Trim and clip chrome in the mockup are separate from these effect stubs.

### 4.2 Runtime UI (`InspectorStubSections`)

Same structure, all controls **disabled** (`stub-control`):

| Control | Stub default | Notes |
|---------|--------------|--------|
| Color Grade | `None` | Placeholder for LUT/preset; not in MVP |
| Brightness | `100%` | Product language → **Exposure** when implemented |
| Contrast | `100%` | Neutral = 100% UI → `1.0` in `eq` |
| Saturation | `100%` | Neutral = 100% → `1.0` in `eq` |

[BUILD_ORDER.md](../BUILD_ORDER.md) Phase 4.3: stubs stay disabled or collapsed until effects pipeline exists — avoid sliders that imply live grading before Rust/export support.

[INTERFACES.md](../../clipcraft/src/INTERFACES.md) documents transform/color/video as **visual stubs** until an effects pipeline exists.

### 4.3 Naming alignment (mockup vs MVP)

| Mockup label | Recommended shipping label | Rationale |
|--------------|----------------------------|-----------|
| Brightness | **Exposure** | Matches user mental model (Premiere/Lumetri “Exposure”); maps to `eq` brightness and/or gamma |
| (missing) | **Temperature** | Common fix for WB; mockup omits it — **add** when implementing B-1.13-07 |
| Color Grade | **Look** or keep **Color Grade** | Disabled until LUT/preset V2 |

When mockup HTML is next updated for screenshot parity, add a Temperature slider and rename Brightness → Exposure; until then, BUILDSET “brightness, contrast, saturation” can be read as **exposure + contrast + saturation + temperature**.

---

## 5. FFmpeg: `eq`, `hue`, `lut3d`, and serious grading limits

Today export in `clipcraft/src-tauri/src/ffmpeg.rs` is **trim + concat + encode** with no video filters. Color MVP adds a **per-clip filter fragment** before scale/pad and concat.

### 5.1 Filters that map to MVP controls

| UI control | Primary FFmpeg filter | Typical mapping |
|------------|----------------------|-----------------|
| Exposure | `eq` | `brightness` (−1…1, small steps) and/or `gamma` (e.g. 0.45–2.2); pick one UX curve and document it |
| Contrast | `eq` | `contrast` (1.0 = neutral) |
| Saturation | `eq` | `saturation` (0.0 = mono, 1.0 = neutral, up to ~2.0 sane UI max) |
| Temperature | `colortemperature` | Kelvin (e.g. 2000–11000, 6500 neutral) **or** mild `colorbalance` if build lacks `colortemperature` |

Alternative saturation-only path: `hue=s=…` (hue rotation less relevant for MVP).

Example **neutral** chain (values illustrative):

```text
colortemperature=temperature=6500:mix=1,
eq=brightness=0:contrast=1:saturation=1:gamma=1
```

Order matters: temperature before contrast/sat is a reasonable default (WB then grade).

### 5.2 LUT export

```text
lut3d=filename=/path/to/look.cube
```

Requires bundling or user path, legal review for shipped looks, and **no** UI in V1.13.

### 5.3 What FFmpeg does **not** give us (vs “serious” grading)

| Limitation | Impact on RenderEdit Studio |
|------------|---------------------|
| **Interactive preview** | Filters are not applied by `<video>`; real WYSIWYG needs WebGL/CSS approximation, periodic proxy renders, or native frame pipeline — each has cost/accuracy tradeoffs |
| **Bit depth** | Many builds process 8-bit YUV in filters; banding on strong grades; acceptable for “basic fix,” not for cinema finish |
| **No built-in scopes** | We cannot show waveform/vectorscope without analyzing frames (CPU) or a future scope widget |
| **No lift/gamma/gain wheels** | Would be custom UI + filter chain tuning, poor ROI for V1 |
| **Keyframes** | `sendcmd`/`zmq` or per-segment graphs explode complexity; defer past V1.20 |
| **Performance on long timelines** | Per-clip filter + re-encode already planned; grading adds CPU per segment; **proxies (B-1.20-03)** help scrubbing, not final export |
| **HDR / wide gamut** | Rec.709 SDR assumption for V1.x sequence settings ([B-1.13-01](../BUILDSET.md)) |

**Conclusion:** FFmpeg is adequate for **V1 basic primary corrections** on export. It is **not** a substitute for Resolve’s color science, GPU real-time pipeline, or scopes.

### 5.4 Preview strategy (recommended)

1. **Export:** authoritative FFmpeg graph (same math as documented mapping).
2. **Program monitor (MVP):** CSS `filter` on the video element (`brightness`, `contrast`, `saturate`) plus optional **sepia / hue-rotate** hack for temperature — fast, slightly mismatched vs `eq`/`colortemperature`.
3. **Document** “preview approximate, export final” in UI footnote until preview uses the same coefficients (V1.18+ or WebGL shader pass).

---

## 6. Recommended MVP (inspector primary correction)

**Ship in V1.13** per [B-1.13-07](../BUILDSET.md): live sliders wired to clip state and export.

### 6.1 Controls (four sliders + disabled look)

| Control | UI range (suggested) | Default | Stored on clip |
|---------|----------------------|---------|----------------|
| Exposure | −100 … +100 (0 = neutral) | 0 | `colorExposure` |
| Contrast | 0 … 200 (100 = neutral) | 100 | `colorContrast` |
| Saturation | 0 … 200 (100 = neutral) | 100 | `colorSaturation` |
| Temperature | −100 (cool) … +100 (warm) | 0 | `colorTemperature` |
| Color Grade | — | `none` | reserved; no op |

Extend `TimelineClip` (and `ExportClip`) in Rust/TS; default omitted fields = neutral.

### 6.2 FFmpeg build ID (new, suggested)

| ID | Type | Task |
|----|------|------|
| **B-1.13-07a** | RS | Map clip color fields → `colortemperature` + `eq` in segment export |
| **B-1.13-07b** | FE | Program monitor CSS preview from same normalized coefficients |
| **B-1.13-07** | UI | Inspector sliders (existing ID) |

### 6.3 Explicit non-goals for MVP

- Wheels, curves, HSL qualifiers, power windows  
- LUT import UI (post–V1.20)  
- Keyframed grades  
- Scopes and split-view before/after  
- Per-track or adjustment-layer grades (wait until V2 compositing model is clear)

---

## 7. Path to V1.20

```mermaid
flowchart LR
  subgraph v113 [V1.13]
    A[Clip color fields]
    B[Inspector sliders]
    C[FFmpeg eq + temperature on export]
    D[Approx program preview]
  end
  subgraph v116 [V1.16–V1.17]
    E[V2 compositing]
    F[Grades before overlay in filter graph]
  end
  subgraph v120 [V1.20]
    G[Bundled FFmpeg B-1.20-01]
    H[Proxies B-1.20-03]
    I[HW encode B-1.20-02]
  end
  subgraph post [Post V1.20]
    J[LUT3D presets]
    K[Curves / wheels optional]
  end
  A --> B --> C
  B --> D
  C --> E --> F
  C --> G
  D --> H
  G --> J
```

| Milestone | Color-related work |
|-----------|-------------------|
| **V1.13** | MVP primary correction; stubs replaced with live controls; export applies filters per clip segment |
| **V1.14–V1.15** | Dissolves/titles — ensure graded pixels are composited **after** clip grade in graph order |
| **V1.16–V1.17** | V2/PiP: grade applies per clip before `overlay`; opacity on Video section ([B-1.13-08](../BUILDSET.md)) |
| **V1.18** | Speed/rotate segments: re-use same color filter prefix on each encoded segment |
| **V1.19** | Markers — no color impact |
| **V1.20** | **Bundled FFmpeg** guarantees `eq`/`colortemperature`/`lut3d` availability; **proxies** improve edit responsiveness; no new grading features required for “basics complete” |
| **After V1.20** | **LUT** file picker + `lut3d`; optional “Color Grade” preset list; consider `BUILDSET-V2.md` for curves/wheels |

V1.20 is **release polish**, not a color feature gate. The MVP should be **fully usable** at V1.13; V1.20 hardens distribution (FFmpeg bundled) and performance (proxies/HW encode).

---

## 8. Risks and open decisions

1. **Preview vs export parity** — Accept CSS approximation for V1.13 or delay “live” sliders until shader preview lands.  
2. **`colortemperature` availability** — Verify on all bundled FFmpeg targets (Linux/Win/macOS); fallback to `colorbalance` coefficients.  
3. **FEATURES.md vs BUILDSET** — FEATURES V1.13 section lists sequence settings only; BUILDSET assigns Color sliders to V1.13. **Treat BUILDSET B-1.13-07 as source of truth** for color MVP timing.  
4. **10-bit / log source** — Document “display-referred SDR grading” only; log profiles may look wrong without LUT — future LUT work.  
5. **Undo** — Color edits must participate in editor undo ([B-1.4-07](../BUILDSET.md)) when sliders go live.

---

## 9. Summary

- **Resolve Color page** = separate grading app inside the NLE; RenderEdit Studio stays on **Edit inspector** with four primary sliders.  
- **Wheels, curves, LUTs** = professional vocabulary; mockup **Color Grade: None** foreshadows LUTs **after V1.20**, not V1.13.  
- **FFmpeg** `eq` + `colortemperature` (+ later `lut3d`) covers export for MVP; it does not provide scopes, wheels UI, or interactive GPU grading.  
- **MVP:** exposure, contrast, saturation, temperature → clip metadata → segment filter chain; approximate CSS preview.  
- **V1.20:** bundle FFmpeg and proxies/HW encode; grading feature set unchanged unless preview parity or LUT prep is explicitly scheduled.