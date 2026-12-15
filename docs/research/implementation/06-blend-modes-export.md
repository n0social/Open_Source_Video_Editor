# 06 — Blend modes on V2 export (and preview gap)

**Branch:** `cursor/implementation-research-8a33`  
**Build IDs:** `B-1.13-08` (inspector UI), `B-1.16-04` / `B-1.17-03` (V2 composite)  
**Research:** [`blend-modes.md`](../blend-modes.md)

---

## 1. What is stored today

| Layer | Field | Behavior |
|-------|-------|----------|
| **Editor model** | `clip.video.blendMode` (`ClipBlendMode`: normal, multiply, screen, overlay) | `ClipVideoSection.tsx` — user can select non-normal |
| **Wire / export** | `ExportClip.blend_mode: String` | Set in `timelineClipToExportWire` (`clip-schema.ts`) |
| **Inspector copy** | Hints | Non-normal stored; **V1.16 export composites Normal overlays at 100%** |
| **Opacity** | `opacity_percent` | Applied in **`segment_video_filter_chain`** via `colorchannelmixer=aa=…` (V1 segments + overlay chain) |

**Evidence:** `composite_v2_overlays_on_base` builds only:

```text
[current][inp]overlay=0:0:enable='between(t,start,end)'[out]
```

No read of `overlay.clip.blend_mode`. `rg blend_mode ffmpeg.rs` → struct + defaults + serde only.

**Program monitor:** V2 overlay `<video>` has transform + color CSS filters; **no** `mix-blend-mode`, **no** opacity from clip video settings on overlay element (export applies opacity in filter chain for V2 segments).

---

## 2. FFmpeg: `overlay` vs `blend` filter

| Filter | Use when |
|--------|----------|
| **`overlay=x:y`** | **Normal** compositing with optional alpha (pre-multiplied in `yuva420p` PiP). Fast; standard for timed V2 enable expressions. |
| **`blend=all_mode=<mode>:all_opacity=1`** | **Non-normal** per-pixel modes between two **same-size** full frames. |

`overlay` does **not** accept multiply/screen mode flags in stable FFmpeg — prefer explicit **`blend`** for non-normal.

### 2.1 Curated V1.x export set (V2 chain)

Match inspector dropdown initially:

| `blend_mode` (TS) | FFmpeg `blend` `all_mode` | Notes |
|-------------------|---------------------------|-------|
| `normal` | *(use `overlay`)* | Keep current path; honor alpha from `opacity_percent` + `yuva420p` for PiP |
| `multiply` | `multiply` | |
| `screen` | `screen` | |
| `overlay` | `overlay` | Piecewise; verify vs CSS |

Defer: soft light, HSL component modes (`blend-modes.md` §3.2 table).

### 2.2 Graph shape (one V2 clip step)

For non-normal modes:

```text
[fg]format=rgba,colorchannelmixer=aa=0.8[fg_a]
[base][fg_a]blend=all_mode=multiply[vout]
```

Refactor `composite_v2_overlays_on_base`:

- `blend_mode == "normal"` → existing `overlay` fragment
- else → `blend` fragment with mapped `all_mode`

### 2.3 PiP

Disable non-normal blend in UI when transform is PiP-sized (V1.x) — `blend` expects full-frame inputs.

---

## 3. Implementation phases

| Phase | Work | Owner |
|-------|------|-------|
| **BM-0** | `blend_mode_to_ffmpeg(mode)` + bundled filter validation | Rust |
| **BM-1** | Thread `blend_mode` into `composite_v2_overlays_on_base` | Rust |
| **BM-2** | Unit tests on filter_complex substrings | Rust |
| **BM-3** | Inspector chips / V2-only enablement | FE |
| **BM-4** | Program monitor `mix-blend-mode` or canvas | Playback |

---

## 4. Tests & preview gap

Rust fragment tests + `ffmpeg -filters` CI gate. Program monitor lacks blend preview until BM-4 — show **`Preview approximate`** (see `05-transition-preview.md`).

**Files:** `ffmpeg.rs`, `ClipVideoSection.tsx`, `ProgramMonitor.tsx`, `docs/FFMPEG.md`.