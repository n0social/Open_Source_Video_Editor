# Blend modes — research for RenderEdit Studio

**Status:** Research · **Branch:** `cursor/research-blend-modes-8a33`  
**Audience:** Compositing (S9), playback (S4), export (S6) implementers  
**Related build IDs:** `B-1.13-08` (inspector opacity + blend), `B-1.16-01` / `B-1.16-04` (V2 composite export), `B-1.17-03` (PiP overlay chain)

---

## 1. Summary

Blend modes control how a **foreground** layer (upper track / clip) combines with whatever is **already in the composite buffer** (lower tracks and background), typically on a per-pixel basis in **normalized RGB** (0–1 or 0–255). Resolve and Premiere expose the same *family* of modes as Photoshop/CSS: luminance blends (Multiply, Screen), contrast blends (Overlay, Soft Light), component blends (Hue, Color, Luminosity), and others.

RenderEdit Studio’s **V1.x plan** separates concerns:

| Milestone | Blend / opacity scope |
|-----------|------------------------|
| **V1.13** (`B-1.13-08`) | Inspector **opacity** + **blend mode** UI; depends on transform (`B-1.13-06`) |
| **V1.16** | **V2 over V1**; `FEATURES.md` specifies **opacity 100% only** and normal compositing for first ship |
| **V1.17+** | PiP + richer overlay filter chains on export |

**Recommendation:** Persist `opacity` and `blendMode` on every video clip from V1.13 in the editor model (S3), drive **program preview** with the same math as export once V2 exists, and phase **export** blend support: **Normal + opacity** at V1.16, then a **curated subset** of modes via FFmpeg `blend` when V2/PiP export matures (V1.17–V1.18). Do not promise Premiere/Resolve **full mode parity** in V1.x without explicit build IDs.

---

## 2. Reference behavior (DaVinci Resolve & Adobe Premiere)

### 2.1 Where editors expose blend modes

| App | Location | Notes |
|-----|----------|-------|
| **Premiere Pro** | Effect Controls → **Opacity** → **Blend Mode** | Applies to the clip on its video track; composite order = track stacking (V1 bottom, higher tracks on top). |
| **DaVinci Resolve** | Inspector → **Composite** → **Composite Mode** (Edit page) | Same conceptual stack; Fusion page uses separate merge tools (out of RenderEdit Studio V1.x scope). |

Both assume **linear-ish display workflow** in the UI but operate on **display-referred** clip pixels in practice (imported video is usually already gamma-encoded). Pro apps still produce predictable, repeatable results; RenderEdit Studio should document that we composite in **8-bit sRGB-like space** unless we add explicit linear/lighting pipeline later.

### 2.2 Opacity vs blend mode

- **Opacity** \(\alpha \in [0,1]\): scales the foreground contribution before or during the blend. In Normal mode, the usual over-operator is:  
  \(\text{out} = \alpha \cdot F + (1 - \alpha \cdot F_a) \cdot B\)  
  (exact handling of straight vs premultiplied alpha matters for correctness.)
- **Blend mode**: defines a function \(f(F, B)\) that replaces the “replace foreground” step; opacity typically mixes the *result* of \(f\) with \(B\).

Order in a typical clip stack (bottom → top):

1. Decode frame  
2. **Transform** (scale, position, rotation)  
3. **Color** (brightness / contrast / saturation in RenderEdit Studio V1.13)  
4. **Opacity**  
5. **Blend** into composite below  

RenderEdit Studio should keep this order aligned with inspector tabs (Transform → Color → Video) to match user expectations from Premiere/Resolve.

### 2.3 Mode catalog (grouped)

The lists below are what users expect from the **Opacity / Composite** dropdowns. Naming is mostly shared across Premiere and Resolve; Resolve adds a few variants in some versions (e.g. **Color Dodge** vs **Linear Dodge**).

#### Normal

| Mode | Behavior (simplified) |
|------|------------------------|
| **Normal** | Standard alpha compositing (source over destination). |
| **Dissolve** | Stochastic transparency (noise/dither); not a closed-form per-pixel blend. Rare in offline export; often preview-only or requires temporal noise. |

#### Darken / “multiply family”

| Mode | Formula (per channel, \(F,B \in [0,1]\)) |
|------|-------------------------------------------|
| **Darken** | \(\min(F, B)\) |
| **Multiply** | \(F \cdot B\) |
| **Color Burn** | \(1 - \min(1,\, (1-B)/F)\) (with guards when \(F=0\)) |
| **Linear Burn** | \(F + B - 1\) (clamped) |
| **Darker Color** | RGB triple with lower luminance wins |

#### Lighten / “screen family”

| Mode | Formula |
|------|---------|
| **Lighten** | \(\max(F, B)\) |
| **Screen** | \(1 - (1-F)(1-B)\) |
| **Color Dodge** | \(B / (1-F)\) (guards) |
| **Linear Dodge (Add)** | \(\min(1,\, F + B)\) |
| **Lighter Color** | RGB triple with higher luminance wins |

#### Contrast / overlay family

| Mode | Notes |
|------|-------|
| **Overlay** | Multiply if \(B < 0.5\) else Screen (piecewise) |
| **Soft Light** | Pegtop / Photoshop variant (several definitions exist) |
| **Hard Light** | Overlay with \(F\) and \(B\) swapped |
| **Vivid Light** | Burn/Dodge driven by \(F\) |
| **Linear Light** | Linear Burn/Dodge driven by \(F\) |
| **Pin Light** | Threshold combination of Lighten/Darken |
| **Hard Mix** | High-contrast posterization to 0/1 |

#### Inversion / arithmetic

| Mode | Formula |
|------|---------|
| **Difference** | \(\|F - B\|\) |
| **Exclusion** | \(F + B - 2FB\) |
| **Subtract** | \(B - F\) (clamped) |
| **Divide** | \(B / F\) (guards) |

#### HSL component

| Mode | Behavior |
|------|----------|
| **Hue** | Hue from \(F\), sat/lum from \(B\) |
| **Saturation** | Saturation from \(F\), hue/lum from \(B\) |
| **Color** | Hue + sat from \(F\), lum from \(B\) |
| **Luminosity** | Luminance from \(F\), hue + sat from \(B\) |

Premiere’s dropdown is a **subset** of the full Photoshop list; Resolve is **similar**. Implementers should treat **Soft Light**, **Pin Light**, and **Hard Mix** as “verify against reference stills” modes because published formulas differ slightly between apps.

### 2.4 Compositing pipeline (multi-track)

```text
[V1 clip A]──┐
             ├──► composite buffer (sequence resolution)
[V1 clip B]──┘      ▲
 (sequential         │
 on one track)       │ blend + opacity
                      │
[V2 clip]─────────────┘
 (single active clip per time, or layered if supported later)
```

For RenderEdit Studio **V1.16**:

- One **active** clip per track at a given timeline time (no crossfade on V2 until transitions ship on that track).
- **V2** paints over **V1** with **Normal** and \(\alpha = 1\) initially.
- **Empty / gap** on V1 is normally **black** or **sequence background**; document the choice (Resolve uses timeline background; Premiere uses black in many setups). Consistency between **preview** and **export** matters more than matching every pro default.

---

## 3. Implementation options for RenderEdit Studio

### 3.1 Program monitor preview

Today the app uses an HTML **`<video>`** element for program preview (`clipcraft/src/components/Preview.tsx` / program monitor path). That path supports **opacity** via `element.style.opacity` only for the whole element, not per-pixel blend modes.

| Approach | Pros | Cons |
|----------|------|------|
| **CSS `mix-blend-mode`** on stacked elements | Simple for two layers | Poor fit for trimmed clips, transforms, and letterboxing; no universal 10-bit/HDR path; harder to match FFmpeg |
| **Canvas 2D** `globalCompositeOperation` | Maps many modes (`multiply`, `screen`, `overlay`, …) | No full Premiere list; performance on 4K; must composite transforms manually |
| **WebGL / WebGPU** fragment shader | Full mode set, one code path for all clips | Engineering cost; shader must mirror export math |
| **Decode frames in Rust + ship RGBA to UI** | Single source of truth possible | Heavy CPU; latency for scrubbing |

**Practical V1.x path:**  
- **V1.13:** Opacity on a single visible clip via video alpha or element opacity; store `blendMode` in project JSON but show “effective when layered (V2+)” or apply only when a second layer exists in debug.  
- **V1.16+:** Two-layer composite in **Canvas 2D or WebGL** for program monitor, sharing blend coefficients with export reference tests.

### 3.2 Export (FFmpeg / libavfilter)

RenderEdit Studio export today (`clipcraft/src-tauri/src/ffmpeg.rs`) is **per-clip trim + concat** without a compositing graph. Multi-track export will use **filter_complex**.

| Building block | Role |
|----------------|------|
| **`overlay`** | Places a second video on the first at \((x,y)\); respects **alpha** in overlays (e.g. ProRes 4444, PNG sequences). Default blending is **normal** source-over. |
| **`blend`** | Pixel-wise blend of two **same-size** streams; `blend=all_mode=<mode>:all_opacity=<0-1>` supports modes including `multiply`, `screen`, `overlay`, `softlight`, `hardlight`, `difference`, `exclusion`, `add`, `subtract`, `divide`, `darken`, `lighten`, `average`, `burn`, `dodge`, `linearlight`, `vividlight`, `pinlight`, `hardmix`, `phoenix`, etc. |
| **`format=gbrpf32le`** (optional) | Higher precision intermediate for chained blends; slower. |
| **`scale` / `pad` / `rotate`** | Transform before blend (PiP, `B-1.17-03`). |

**Mapping RenderEdit Studio enum → FFmpeg `blend` mode** (initial):

| RenderEdit Studio mode | FFmpeg `blend` `all_mode` |
|----------------|---------------------------|
| Normal | Use `overlay` with alpha, not `blend=normal` (performance) |
| Multiply | `multiply` |
| Screen | `screen` |
| Overlay | `overlay` |
| Soft Light | `softlight` |
| Hard Light | `hardlight` |
| Darken | `darken` |
| Lighten | `lighten` |
| Color Dodge | `dodge` |
| Color Burn | `burn` |
| Difference | `difference` |
| Exclusion | `exclusion` |
| Add | `addition` |
| Subtract | `subtract` |
| Divide | `divide` |
| Hue / Saturation / Color / Luminosity | **No single filter** — requires custom `geq` or GLSL in `lavfi` or preprocess in shader; defer post–V1.18 |

**Dissolve:** Not a static `blend` mode; use **noise overlay**, **frame-indexed dither**, or restrict to **preview-only**.

**Opacity:** `blend=all_opacity=0.5` or `overlay` with `format=yuva420p` and alpha scaled via `colorchannelmixer=aa=0.5`.

Example skeleton (two full-frame 1080p inputs, V2 over V1, Multiply at 80%):

```bash
ffmpeg -i v1.mp4 -i v2.mp4 -filter_complex "
  [0:v][1:v]scale2ref[base][fg];
  [fg]format=rgba,colorchannelmixer=aa=0.8[fg_a];
  [base][fg_a]blend=all_mode=multiply:all_opacity=1[outv]
" -map "[outv]" …
```

(Exact graph depends on transform, trim, and whether we use `overlay` for Normal and `blend` only for non-normal modes.)

### 3.3 WebGL/CSS vs FFmpeg — parity strategy

| Concern | WebGL / preview | FFmpeg export |
|---------|-----------------|---------------|
| **Color space** | Assume sRGB 8-bit | `format=yuv420p` for H.264; slight YUV rounding vs RGB preview |
| **Soft Light** | Pick one formula (Photoshop) | `blend=softlight` may differ — **golden-frame** diff |
| **HSL modes** | Straightforward in shader | Custom expression or skip in V1.x export |
| **Performance** | GPU, real-time target 30fps @ 1080p | Offline; can use float formats |

**Rule for product trust:** For any mode exposed in the inspector, **exported pixels** must match **program monitor** within a documented tolerance (see §5). If export cannot match yet, **disable** that mode in UI or mark “Preview only” in release notes.

---

## 4. Feasibility in RenderEdit Studio V1.x

### 4.1 Editor model (S3)

Add to video clip (or clip video properties):

```typescript
type BlendMode =
  | "normal"
  | "multiply"
  | "screen"
  | "overlay"
  | "softLight"
  | "hardLight"
  | "darken"
  | "lighten"
  | "colorDodge"
  | "colorBurn"
  | "difference"
  | "exclusion";
  // extend only with tests + FFmpeg mapping

interface VideoClipComposite {
  opacity: number;       // 0..1, default 1
  blendMode: BlendMode;  // default "normal"
}
```

Serialize in `.oseproj` from the persistence workstream (S5). Default values keep **V1.0 projects** valid.

### 4.2 Version gating (aligned with `BUILDSET.md` / `FEATURES.md`)

| Version | Feasibility |
|---------|-------------|
| **V1.0–V1.12** | No V2 — blend mode is **dormant** data except optional future-proofing. |
| **V1.13** | Ship **opacity** + **blend mode** controls (`B-1.13-08`). Preview: opacity on single clip; tooltip if V2 not present. |
| **V1.14** | Crossfade on **V1 cut point** uses `xfade`, not clip blend mode — keep concepts separate. |
| **V1.15** | Text on V2 — **Normal** burn-in via `drawtext` / ASS; text clip may ignore blend until alpha titles land. |
| **V1.16** | **Must-have:** V2 **Normal**, full opacity, `overlay` export (`B-1.16-04`). **Stretch:** non-normal modes if preview already implements them. |
| **V1.17** | PiP positioning + opacity; add **Multiply/Screen/Overlay** on export for PiP use cases (logos, watermark-style graphics — user content only). |
| **V1.18–V1.20** | Remaining blend modes, HSL family, dissolve — only if demanded by tests and build IDs. |

### 4.3 Risk register

| Risk | Mitigation |
|------|------------|
| Preview/export mismatch | Shared test vectors; limit shipped modes |
| YUV vs RGB | Composite in RGB in filters (`format=rgb24` / `gbrp`) before final `yuv420p` |
| Performance on long timelines | Export graph per segment, cache stills for scrubbing later (out of V1.x) |
| Scope creep vs “simple editor” | Ship **≤12 modes** in first compositing release |

---

## 5. Testing expectations

### 5.1 Reference assets

Create a small **still suite** under `clipcraft/testdata/blend/` (do not commit large video):

- `foreground.png` — RGBA with text + partial transparency  
- `background.png` — horizontal gradient  
- **Per mode:** expected PNG exported from **Resolve or Premiere** (document version + mode name) OR from a known-good Photoshop stack  

### 5.2 Automated checks

| Layer | Test |
|-------|------|
| **Unit** | Blend math functions (pure TS or Rust): Multiply, Screen, Overlay at corners \((0,0),(0,1),(1,0),(1,1)\) |
| **FFmpeg integration** | Run `blend` graph on stills; compare to golden PNG (max per-channel delta ≤ **2** on 8-bit, or SSIM ≥ **0.98**) |
| **Preview (optional CI)** | Headless WebGL/Canvas snapshot vs same golden (flaky — run nightly, not every PR) |
| **E2E (manual / release)** | V1.16 project: V2 logo at 50% Screen over V1; eyeball + exported file in VLC |

### 5.3 Manual QA script (release checklist)

1. V1 only: opacity 50% — export matches preview brightness.  
2. V2 Normal: upper clip occludes lower; edges after transform align in preview and export.  
3. Multiply + Screen on PiP corner preset (`B-1.17-01`).  
4. Regression: concat-only timeline (no V2) byte-identical to pre-composite export.  
5. Error UX: blend mode on clip when FFmpeg build lacks `blend` filter (probe at startup or catch filter init errors).

### 5.4 Acceptance criteria for “blend mode done”

- Mode appears in inspector and persists in project file.  
- Program monitor shows correct stacking with **≤1 frame** lag acceptable during scrub.  
- Export pixel diff within §5.2 tolerance for all **shipped** modes.  
- Documented list of **unsupported** modes (Dissolve, HSL family) until implemented.

---

## 6. Open questions

1. **Timeline background** for gaps on V1 — black vs user-selectable (affects Screen/Add modes).  
2. **Whether V1.13 ships blend dropdown before V2** — UI precedent vs confusion (recommend: ship with disabled state or “requires V2” hint).  
3. **Float compositing** in export for quality vs speed (`gbrpf32le` vs `rgb24`).  
4. **Alignment with mockup inspector** — confirm tab order Video vs Color when opacity lives under Video.

---

## 7. References

- Adobe Premiere: Opacity effect / blend mode (Effect Controls).  
- Blackmagic: Edit page Inspector → Composite mode.  
- FFmpeg filters: [`blend`](https://ffmpeg.org/ffmpeg-filters.html#blend), [`overlay`](https://ffmpeg.org/ffmpeg-filters.html#overlay).  
- CSS: [`mix-blend-mode`](https://developer.mozilla.org/en-US/docs/Web/CSS/mix-blend-mode) (preview only; not authoritative for export).  
- RenderEdit Studio: `docs/BUILDSET.md` (V1.13, V1.16, S9), `docs/FEATURES.md`, `docs/FFMPEG.md`, `clipcraft/src-tauri/src/ffmpeg.rs`.