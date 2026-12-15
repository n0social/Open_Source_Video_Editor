# Audio-only effects — agent packages (RenderEdit)

**Branch:** `cursor/audio-effects-roadmap-8a33`  
**Status:** Research only (no implementation)  
**Last updated:** 2026-12-14  
**Baseline:** `origin/cursor/wave3-integration-8a33` (RenderEdit Studio — Tauri + React + bundled FFmpeg)  
**Audience:** Coordinator (Sky), **Group-Audio-D**, **Agent-Effects**, export (S6), inspector (S2)

**Companion docs:** [`effects.md`](./effects.md) · [`EFFECTS_DIFFICULTY_ASSESSMENT.md`](./EFFECTS_DIFFICULTY_ASSESSMENT.md) (video FX) · [`FEATURE_ROADMAP_POST_MVP.md`](../FEATURE_ROADMAP_POST_MVP.md) · [`FEATURES.md`](../FEATURES.md) · [`FFMPEG.md`](../FFMPEG.md) · [`docs/debug/A1_EXPORT_EDIT_MIX_REPORT.md`](../debug/A1_EXPORT_EDIT_MIX_REPORT.md)

---

## Executive summary

RenderEdit already treats **A1 fundamentals on the Edit tab**: trim, **gain (dB)**, **mute**, meters, waveforms, solo, detach/link, and **V1.18 speed** with optional **`atempo`** on the linked bed (`segment_audio_filter` in `ffmpeg.rs`). **Cross dissolve** audio uses **`acrossfade`** on the timeline — not a clip stack.

Sky’s ask is a **Premiere-style audio FX library** on a dedicated **Audio Effects** inspector surface: reorderable per-clip stack on **A1** (and on the **audio path** of V1 when linked), analogous to post-MVP **`clip.effects[]`** for video — **not** replacing Edit-tab gain/mute/trim.

| Recommendation | Choice |
|----------------|--------|
| **Package delivery order** | **B → A → C → D** (EQ/filters first, then dynamics/restoration, then space, then creative modulation) |
| **First shipped trio (after Pack 0 foundation)** | **1) Parametric / 3-band EQ** · **2) Compressor** · **3) Limiter** |
| **Why that trio** | Pairs with existing gain; covers dialogue/podcast 80% case; all **FFmpeg-native** (`equalizer`/`firequalizer`, `acompressor`, `alimiter`); **Web Audio** preview is reasonable (Biquad + DynamicsCompressor + waveshaper/limiter approx) |

**Honest parity:** Adobe’s **DeNoise**, **DeReverb**, and **Automatic Loudness** use licensed / ML stacks. FFmpeg gives **good deterministic approximations** (`afftdn`, `arnndn`, `loudnorm`) — not iZotope-class restoration. Label tiers in UI: **Classic (FFmpeg)** vs **Enhanced (ML, optional future)**.

---

## Codebase baseline (audio today)

| Area | Location | State |
|------|----------|--------|
| Edit tab audio | `InspectorAudioSection.tsx` | **Gain + mute** on `ClipAudioMix` (`audioGainDb`, `audioMuted`) |
| A1 selection | `InspectorPanel.tsx` | Standalone/detached A1: trim section + audio mix; linked: mix on V1/A1 note |
| Types | `types.ts` | `A1TimelineClip` has trim + mix **only** — no `a1Effects[]` |
| V1 speed / pitch | `InspectorEffectsTab.tsx` | **Speed %** + `maintainPitch` → `atempo` on **V1 bed** export |
| V1 export audio chain | `ffmpeg.rs` → `segment_audio_filter` | `volume` (mute/gain) → optional `atempo` |
| A1 mix export | `ffmpeg.rs` → `a1_mix_audio_filter_chain` | `atrim` → `volume` → `adelay` → `amix` |
| Video effect stub | `clip-schema.ts` → `effects[]` | Pattern to mirror for audio instances + `params` |
| Inspector tabs | `InspectorPanel.tsx` | `edit` \| `effects` (video speed) \| `transitions` — **no Audio Effects tab yet** |

**Canonical audio processing order (target):**

```text
decode → [trim in source time]
       → [speed / retime: atempo on bed only today; keep separate from creative pitch]
       → Edit-tab gain/mute (volume)
       → a1Effects[] top → bottom (user reorder)
       → track mix (amix / acrossfade / master bus future)
```

**Linked audio policy:** Persist **`a1Effects[]` on the timeline clip that owns the audio** — `TimelineClip` when `audioLink` is linked (export applies stack in `segment_audio_filter` before mix), `A1TimelineClip` when detached/standalone (stack in `a1_mix_audio_filter_chain` between `volume` and `adelay`). Inspector shows the same stack from **Audio Effects** tab for both selection kinds; Edit tab keeps gain/mute only.

---

## Difficulty legend

| Size | Meaning |
|------|---------|
| **S** | One FFmpeg audio filter (or trivial chain); few params; Web Audio mapping straightforward; ≤1 agent PR after foundation. |
| **M** | Multi-band or multi-stage chain; partial preview parity; export wire + both V1/A1 paths. |
| **L** | Weak FFmpeg analog, long CPU, or fragile preview; may ship **export-first**. |
| **XL** | ML model / external binary / true de-reverb; optional “Enhanced” tier or defer. |

**Preview columns:** **Web Audio** = scrub/program monitor via `AudioContext` graph on decoded buffer or live tap (future). **Export** = bundled FFmpeg truth.

---

## Pack 0 — Shared foundation (prerequisite for all packages)

| Work item | D | Notes |
|-----------|---|-------|
| `a1Effects[]` schema + `a1EffectsSchema: 1` on clips / `.prj` | **M** | Mirror video FX-01; `kind` + `enabled` + `params` |
| `audioEffectCatalog.ts` + Rust fragment builder | **M** | Same pattern as planned `effectCatalog.ts` for video |
| `a1_audio_effects_filter_fragment(effects)` chained after `volume` | **M** | Used by `segment_audio_filter` + `a1_mix_audio_filter_chain` |
| Inspector **Audio Effects** tab | **M** | New tab or sub-panel; reorder/toggle/params; **not** on Edit tab |
| Selection wiring | **S** | V1 (linked), A1 standalone/detached; disable when source monitor only |
| Web Audio preview service | **M** | Optional v1: **export-only** chip until graph lands; v2: offline peak preview on playhead |
| Tests | **M** | Rust: golden filter strings per `kind`; TS: catalog round-trip |
| CI filter gate | **S** | `ffmpeg -filters` allowlist for audio kinds (like video pack) |

**Agent PR scope (single integration PR):** `cursor/a1-effects-foundation-8a33` — schema, catalog skeleton, empty stack UI, no-op export chain, docs.

**Dependencies:** Post-MVP save/export trust (**Wave 3 SE**) recommended before heavy authoring; **not** hard-blocker for read-only catalog. Requires **bundled FFmpeg** pin (**B-1.20**).

---

## Package A — Dynamics & Restoration

Premiere buckets: **Dynamics** (compressor, limiter, expander) + **Restoration** (deEsser, denoise, dehum, clicks, dereverb) + **Mastering** (loudness). Ship as **2–3 agent PRs** after Pack 0.

### Per-item matrix

| Effect (Premiere-style) | D | FFmpeg / processing | Realism | Preview | Notes |
|-------------------------|---|---------------------|---------|---------|-------|
| **Compressor** | **S** | `acompressor=threshold=…:ratio=…:attack=…:release=…:makeup=…` | Classic | Web Audio `DynamicsCompressorNode` (approx) | First dynamics ship; document dBFS vs Premiere threshold scale |
| **Limiter** | **S** | `alimiter=limit=…:attack=…:release=…` | Classic | WA gain + hard clip approx | Often last in stack before master |
| **Expander / Gate** | **M** | `acompressor` with ratio \< 1, or `compand`, or `agate` (if available in pin) | Classic | WA custom curve | Gate for noise floor; verify `agate` on bundled binary |
| **DeEsser** | **M** | Band-split: `highpass`/`lowpass` + `acompressor` on 4–10 kHz band, merge via `amerge`/`pan`; or `sidechaincompress` | Classic | Split EQ + compressor in WA | Premiere split-band; avoid claiming “exact S-frequency” |
| **DeNoise (light)** | **M** | `afftdn=nr=…:nf=…:tn=1` (non-stationary) | Classic | Partial (noise profile not interactive in WA) | Good for steady hiss |
| **DeNoise (strong)** | **L** | `arnndn=m=…` (RNNoise model file) | **ML** | Export-first likely | Ship model in `resources/`; license check; CPU cost |
| **DeHummer** | **M** | `highpass=f=80` + `equalizer` notches at 50/60 Hz harmonics (user mains 50/60) | Classic | WA biquads | No adaptive tracking in v1 |
| **Click / pop remover** | **M** | `adeclick` (if in pin); fallback `adeclip` | Classic | Export-first | Impulsive repair; sparse clicks |
| **DeReverb** | **XL** | No faithful single filter. Approx: `afftdn` + `highpass` + gentle `acompressor`; **ML:** demucs-style / dedicated ONNX — **out of v1** | **ML for real** | Export-only / defer | UI: “Reduce room (mild)” vs true DeReverb; do not imply podcast studio removal |
| **Mastering / loudness** | **M** | Two-pass `loudnorm=I=-16:TP=-1.5:LRA=11` or `loudnorm` + `alimiter` | Classic | WA loudness meter only; normalize on export | Single-slider “Target LUFS” maps to `loudnorm` |

### Package A — agent PR scope

| PR | Branch (suggested) | Scope |
|----|-------------------|--------|
| **A1** | `cursor/a1-fx-dynamics-8a33` | Catalog + export: **Compressor**, **Limiter**, **Expander/Gate**; WA preview for compressor/limiter |
| **A2** | `cursor/a1-fx-restore-lite-8a33` | **DeEsser**, **DeHummer**, **afftdn DeNoise**, **adeclick**; export-first where needed |
| **A3** | `cursor/a1-fx-restore-master-8a33` | **loudnorm** mastering preset; optional **arnndn** behind feature flag; **DeReverb (mild)** as honestly labeled tier |

**Dependencies:** Pack 0. **Web Audio** for A1; A2/A3 may mark “Preview on export” for denoise/dereverb.

### Package A — `.prj` sketch (`a1Effects[]`)

```json
{
  "id": "clip-a1-uuid",
  "audioGainDb": -3,
  "audioMuted": false,
  "a1EffectsSchema": 1,
  "a1Effects": [
    {
      "id": "fx-1",
      "kind": "compressor",
      "enabled": true,
      "params": {
        "thresholdDb": -18,
        "ratio": 3,
        "attackMs": 10,
        "releaseMs": 100,
        "makeupDb": 2
      }
    },
    {
      "id": "fx-2",
      "kind": "deNoise_light",
      "enabled": true,
      "params": { "strength": 12 }
    }
  ]
}
```

### Package A — BUILD_QUEUE rows

| ID | Agent | Deliverable | Depends |
|----|-------|-------------|---------|
| **B-AU-00** | Group-Audio-D + Rust | Pack 0 foundation (`a1Effects[]`, tab shell, chain hook) | Wave 3 SE (soft) |
| **B-AU-A1** | Group-Audio-D | Compressor + limiter + expander/gate | B-AU-00 |
| **B-AU-A2** | Group-Audio-D + Rust | DeEsser, deHum, afftdn, declick | B-AU-A1 |
| **B-AU-A3** | Agent-Rust-Media | loudnorm mastering; optional arnndn / mild room | B-AU-A2 |

---

## Package B — Filter & EQ

Premiere **Filter and EQ**: parametric EQ, high/low pass, bass, vocal enhancer. **Recommended first package** after Pack 0 (foundation for deEsser and vocal chain).

### Per-item matrix

| Effect | D | FFmpeg | Realism | Preview | Notes |
|--------|---|--------|---------|---------|-------|
| **Parametric EQ (3–5 band)** | **M** | `equalizer=f=…:width_type=q:width=…:gain=…` repeated; or `firequalizer` with gain entry string | Classic | WA `BiquadFilterNode` chain | Start with 3 bands (HPF shelf, mid, presence) |
| **Low-pass / High-pass** | **S** | `lowpass=f=…:p=…`, `highpass=f=…:p=…` | Classic | WA biquad | Roll-off order map to `p=` |
| **Bass** | **S** | `equalizer` low shelf or `bass` (if present) | Classic | WA lowshelf | Single “Bass boost” slider |
| **Vocal enhancer** | **M** | Preset: `highpass` + presence `equalizer` + gentle `acompressor` | Classic | WA preset chain | Product preset, not Adobe’s proprietary enhancer |

### Package B — agent PR scope

| PR | Branch | Scope |
|----|--------|--------|
| **B1** | `cursor/a1-fx-eq-core-8a33` | **HPF/LPF** + **3-band parametric** + catalog UI; full WA preview |
| **B2** | `cursor/a1-fx-eq-presets-8a33` | **Bass** + **Vocal enhancer** presets; docs in `FEATURES.md` |

**Dependencies:** Pack 0 only.

### Package B — BUILD_QUEUE rows

| ID | Agent | Deliverable | Depends |
|----|-------|-------------|---------|
| **B-AU-B1** | Group-Audio-D | EQ + HPF/LPF + Audio Effects stack UI v1 | B-AU-00 |
| **B-AU-B2** | Group-Audio-D | Bass + vocal enhancer presets | B-AU-B1 |

---

## Package C — Reverb, Delay, Spatial

Premiere **Reverb**, **Delay**, **Stereo imagery** / channel tools. Creative/spatial; usually **after** EQ/dynamics in user chains (still user-reorderable).

### Per-item matrix

| Effect | D | FFmpeg | Realism | Preview | Notes |
|--------|---|--------|---------|---------|-------|
| **Reverb (room/hall)** | **M** | `aecho=0.8:0.88:…` (cheap); better: `afir` + bundled IR WAV; check `avfilter` `reverb` | Classic | WA `ConvolverNode` + IR asset | Ship 2–3 IR presets in resources |
| **Delay / Echo** | **S** | `adelay=…`, `aecho`, or `apulsator` for tremolo-adjacent | Classic | WA `DelayNode` + feedback | Sync “note” delay optional later |
| **Stereo imagery / widen** | **M** | `extrastereo=m=…`, `stereotools=…`, or `pan=stereo\|…` | Classic | WA `StereoPanner` + mid/side matrix | Extend **pan** concept on Edit mix? **Keep pan/gain on Edit tab**; stack effect = **additional** width (Premiere-style) |
| **Channel mixer** | **M** | `pan` + `volume` per channel; `amerge` for upmix/downmix | Classic | WA channel splitter/merger | Map L/R levels + invert; mono-safe export toggle |

**Existing gain/pan:** Today **no clip pan** on A1 — only gain/mute. **Do not move gain to Audio Effects tab.** Optional **B-AU-C0** adds **static pan** on Edit tab; **channel mixer** effect remains stack-based for Premiere parity.

### Package C — agent PR scope

| PR | Branch | Scope |
|----|--------|--------|
| **C1** | `cursor/a1-fx-delay-8a33` | Delay/echo + WA preview |
| **C2** | `cursor/a1-fx-reverb-8a33` | Reverb preset + IR assets + convolver preview |
| **C3** | `cursor/a1-fx-spatial-8a33` | Stereo widen + channel mixer |

**Dependencies:** Pack 0; B package recommended first (users EQ before space).

### Package C — BUILD_QUEUE rows

| ID | Agent | Deliverable | Depends |
|----|-------|-------------|---------|
| **B-AU-C1** | Group-Audio-D | Delay / echo | B-AU-B1 |
| **B-AU-C2** | Group-Audio-D + Rust | Reverb + IR resources | B-AU-C1 |
| **B-AU-C3** | Group-Audio-D | Stereo imagery + channel mixer | B-AU-C2 |

---

## Package D — Modulation, Time & Pitch

Premiere **Modulation** (flanger, phaser) + **pitch/time** (pitch shifter distinct from **V1.18 speed**).

### Per-item matrix

| Effect | D | FFmpeg | Realism | Preview | Notes |
|--------|---|--------|---------|---------|-------|
| **Flanger** | **M** | `aflanger=delay=…:depth=…:regen=…:speed=…` | Classic | WA modulated delay | LFO rate bounded for export stability |
| **Phaser** | **M** | `aphaser=…` | Classic | WA allpass chain approx | |
| **Pitch shifter** | **M** | `asetrate=48000*factor,aresample=48000` (pitch only); combine with `atempo` if duration must stay | Classic | WA `playbackRate` **changes duration** — document | **Separate from Effects tab speed:** speed = timeline duration; pitch effect = **musical semitones** inside Audio Effects |
| **Chorus (optional)** | **M** | `chorus=…` | Classic | WA | Often grouped with flanger PR |

**Relation to `atempo` / `asetrate` on clip:**

| Control | Surface | Timeline duration | Pitch |
|---------|---------|-------------------|-------|
| **Speed %** (V1.18) | **Effects** tab (video clip) | Changes | Preserved if `maintainPitch` → `atempo` |
| **Pitch shift** | **Audio Effects** tab | Unchanged (v1) | Changes via `asetrate` + `aresample` |
| **Both active** | — | Speed wins on bed first in `segment_audio_filter`; then `a1Effects[]` | Document order: `atempo` **before** stack; pitch effect last |

### Package D — agent PR scope

| PR | Branch | Scope |
|----|--------|--------|
| **D1** | `cursor/a1-fx-modulation-8a33` | Flanger + phaser (+ optional chorus) |
| **D2** | `cursor/a1-fx-pitch-8a33` | Semitone pitch shift; conflict rules with `maintainPitch` / speed |

**Dependencies:** Pack 0; clarify UX copy vs V1.18 speed.

### Package D — BUILD_QUEUE rows

| ID | Agent | Deliverable | Depends |
|----|-------|-------------|---------|
| **B-AU-D1** | Group-Audio-D | Flanger + phaser | B-AU-C3 |
| **B-AU-D2** | Group-Audio-D + Rust | Pitch shifter + export order tests with speed | B-AU-D1 |

---

## Inspector UX (product)

| Surface | Contents | Stays unchanged |
|---------|----------|-----------------|
| **Edit** tab | Trim, **gain**, **mute**, split A/V, V1 color/transform | Yes — Sky requirement |
| **Effects** tab | Video speed / fit-to-fill | Yes |
| **Transitions** tab | Cross dissolve | Yes |
| **Audio Effects** tab (new) | `a1Effects[]` stack, add from catalog, reorder, bypass | New |
| **Timeline** | Optional **AU** badge on A1 blocks when stack non-empty (mirror **FX** badge on video) | Future |

Premiere parity: **Essential Sound** panels are optional later; v1 is **per-clip stack** like Effect Controls audio section.

---

## Export & graph risks

| Risk | Mitigation |
|------|------------|
| Stack ignored on A1 mix | Single `apply_a1_effects()` in both `segment_audio_filter` and `a1_mix_audio_filter_chain` |
| Linked vs detached drift | One owner field on `TimelineClip` + copy to detached A1 on detach action |
| `atempo` + pitch + stack order | Fixed order in Rust; unit tests |
| Real-time preview CPU | Debounce graph rebuild; preview at 48 kHz mono downmix for meters |
| ML model size (`arnndn`) | Optional download / feature flag |
| Filter missing on Linux bundle | CI `ffmpeg -filters` gate per **B-AU-00** |

---

## Coordinator queue snapshot (Wave 9 — audio FX)

Insert in [`BUILD_QUEUE.md`](../BUILD_QUEUE.md) after **Post-MVP-FX** when Sky pulls audio train:

```markdown
### Wave 9 — Audio FX (serialize after Post-MVP-FX or parallel if staffed)

- [ ] **Post-MVP-AU** Audio Effects tab + `a1Effects[]` — research [`research/AUDIO_EFFECTS_PACKAGES.md`](./research/AUDIO_EFFECTS_PACKAGES.md)
- [ ] **B-AU-00** Foundation — `cursor/a1-effects-foundation-8a33`
- [ ] **B-AU-B1** EQ + HPF/LPF — `cursor/a1-fx-eq-core-8a33` (**first user-visible FX**)
- [ ] **B-AU-A1** Compressor + limiter — `cursor/a1-fx-dynamics-8a33` (**2nd / 3rd ship** with B1)
- [ ] **B-AU-B2** Bass + vocal enhancer — `cursor/a1-fx-eq-presets-8a33`
- [ ] **B-AU-A2** Restoration lite — `cursor/a1-fx-restore-lite-8a33`
- [ ] **B-AU-C*** Spatial package — delay → reverb → stereo
- [ ] **B-AU-D*** Modulation + pitch
- [ ] **B-AU-A3** Mastering + optional ML denoise — `cursor/a1-fx-restore-master-8a33`
```

---

## References

| Resource | Path |
|----------|------|
| A1 export mix | `clipcraft/src-tauri/src/ffmpeg.rs` (`segment_audio_filter`, `a1_mix_audio_filter_chain`) |
| Export wire | `clipcraft/src/lib/exportBuild.ts` |
| Audio inspector | `clipcraft/src/components/inspector/InspectorAudioSection.tsx` |
| Video FX roadmap pattern | `docs/research/EFFECTS_DIFFICULTY_ASSESSMENT.md` |
| FFmpeg audio filters | [ffmpeg-filters](https://ffmpeg.org/ffmpeg-filters.html#Audio-Filters) — `acompressor`, `alimiter`, `afftdn`, `arnndn`, `equalizer`, `firequalizer`, `adeclick`, `loudnorm`, `aecho`, `afir`, `aflanger`, `aphaser`, `asetrate`, `pan` |

---

## Decision log

| Date | Decision |
|------|----------|
| 2026-12-14 | Split audio FX into Packages A–D; Edit tab gain/mute/trim unchanged; new Audio Effects tab for `a1Effects[]`. |
| 2026-12-14 | Package order **B → A → C → D**; first three effects: **EQ, Compressor, Limiter**. |
| 2026-12-14 | DeReverb **XL**; mild room reduction only in v1; true ML de-reverb deferred. |

*Author: research task `cursor/audio-effects-roadmap-8a33` (Sky Premiere-style audio FX list).*