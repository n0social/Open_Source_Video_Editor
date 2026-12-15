# 08 — Audio Pack 0 (`a1Effects[]` foundation)

**Branch:** `cursor/implementation-research-8a33`  
**Build ID:** **B-AU-00** (see [`AUDIO_EFFECTS_PACKAGES.md`](../AUDIO_EFFECTS_PACKAGES.md))  
**Research:** Pack 0 § in same doc; video pattern in [`02-post-mvp-fx-plus.md`](./02-post-mvp-fx-plus.md) / Pack 1 `effects[]`

Pack 0 delivers **schema, serialization, inspector shell, and no-op/skeleton export hooks** — no compressor/EQ until Pack B/A.

---

## 1. Goals

| In scope | Out of scope (later packs) |
|----------|----------------------------|
| `a1Effects[]` on timeline clips + `.prj` | Parametric EQ, compressor, limiter (Pack **B** / **A**) |
| `audioEffectCatalog.ts` + Rust fragment builder (empty kinds OK) | Web Audio real-time graph (optional v2) |
| Inspector **Audio Effects** tab (add/reorder/bypass) | Replacing Edit-tab gain/mute |
| Chain hook in `segment_audio_filter` + `a1_mix_audio_filter_chain` | RNNoise / de-reverb ML |

---

## 2. Schema sketch (mirror `clip.effects`)

### 2.1 TypeScript (`types.ts` / `clip-schema.ts`)

```ts
export type A1EffectKind = string; // catalog-driven: "compressor" | "eq3" | …

export interface A1EffectInstance {
  id: string;
  kind: A1EffectKind;
  enabled?: boolean;
  params?: Record<string, number | boolean | string>;
}

export interface A1EffectsOwner {
  a1EffectsSchema?: 1;
  a1Effects?: A1EffectInstance[];
}
```

**Attach to:**

| Clip kind | Storage | Rationale |
|-----------|---------|-----------|
| **V1 `TimelineClip`** with linked audio | `a1Effects[]` on V1 clip | Export applies in `segment_audio_filter` before bed mix |
| **`A1TimelineClip`** detached/standalone | `a1Effects[]` on A1 clip | Export applies in `a1_mix_audio_filter_chain` |

Mirror video: `ClipEffectStub` → `A1EffectInstance` with `params` bag; catalog validates keys per `kind`.

### 2.2 `.prj` / `oseproj.ts`

- Bump project schema minor or add optional fields only (no break).
- Serialize on `TimelineClip` and `A1TimelineClip` when present.
- `a1EffectsSchema: 1` gate for migration — missing field ⇒ empty stack.

Example clip fragment:

```json
{
  "id": "v1-abc",
  "audioGainDb": 0,
  "audioMuted": false,
  "a1EffectsSchema": 1,
  "a1Effects": [
    {
      "id": "afx-1",
      "kind": "placeholder",
      "enabled": true,
      "params": {}
    }
  ]
}
```

**Export wire:** extend `ExportClip` / `ExportA1MixClip` in `ffmpeg.rs` with optional `a1_effects: Vec<A1EffectWire>` (serde snake_case) — parallel to video `effects`.

`exportBuild.ts` maps editor → wire; empty stack omits field.

---

## 3. Inspector — Audio Effects tab

| Piece | File | Notes |
|-------|------|-------|
| Tab enum | `InspectorPanel.tsx` | Add `"audioEffects"` to `InspectorTab` |
| Tab panel | `InspectorAudioEffectsTab.tsx` (new) | Stack list, Add from catalog, reorder, enable toggle |
| Selection | `InspectorPanel.tsx` | Show for V1 clip (linked audio) + A1 clip; hide for source monitor / text |
| Edit tab | `InspectorAudioSection.tsx` | **Unchanged** — gain/mute/trim only |

Copy: *"Creative audio effects stack on the clip. Gain and mute stay on the Edit tab."*

Pack 0 catalog may ship one **`passthrough`** / **`placeholder`** kind for wiring tests.

---

## 4. Export hook points (`ffmpeg.rs`)

### 4.1 Today

```text
segment_audio_filter:
  volume (mute/gain) → optional atempo (speed/maintainPitch)

a1_mix_audio_filter_chain:
  atrim → volume → adelay → amix input label
```

### 4.2 After Pack 0

```text
segment_audio_filter:
  volume → atempo? → a1_audio_effects_filter_fragment(effects) → (none if empty)

a1_mix_audio_filter_chain:
  atrim → volume → a1_audio_effects_filter_fragment(effects) → adelay
```

**Helper:**

```rust
fn a1_audio_effects_filter_fragment(effects: &[A1EffectWire]) -> Option<String> {
  let mut parts = Vec::new();
  for fx in effects.iter().filter(|e| e.enabled) {
    if let Some(s) = audio_effect_filter_for_kind(&fx.kind, &fx.params) {
      parts.push(s);
    }
  }
  if parts.is_empty() { None } else { Some(parts.join(",")) }
}
```

Pack 0: `audio_effect_filter_for_kind` returns `None` for all kinds (or `anull` omitted) — proves ordering without changing sound.

**Speed interaction:** Document order: **`atempo` before creative stack** (matches video); pitch-shifting effect (future) last.

### 4.3 Linked vs detached

| Path | Function | When |
|------|----------|------|
| V1 bed | `export_*_segment` → `segment_audio_filter` | Linked audio on V1 clip |
| A1 mix | `a1_mix_audio_filter_chain` | Detached A1 clips |

Both must call the same fragment builder to avoid drift.

---

## 5. Path to Pack B (EQ) and Pack A (dynamics)

| Pack | Effects | FFmpeg | After Pack 0 |
|------|---------|--------|--------------|
| **B** | HPF/LPF, 3-band EQ, bass shelf | `highpass`, `lowpass`, `equalizer` / `firequalizer` | **B-AU-B1** — first real `kind`s in catalog |
| **A** | Compressor, limiter, gate | `acompressor`, `alimiter`, `agate`? | **B-AU-A1**; Web Audio `DynamicsCompressorNode` approx |

Pack 0 **unblocks** all audio FX PRs: agents only add catalog rows + `audio_effect_filter_for_kind` arms + inspector param controls.

---

## 6. Web Audio preview (optional)

| Tier | Behavior |
|------|----------|
| **v0 (Pack 0)** | **Export-only** chip on Audio Effects tab when stack non-empty |
| **v1** | Offline: decode clip buffer, build `AudioContext` graph on playhead play |
| **v2** | Live tap from program monitor A1 solo path |

Do not block Pack 0 on preview — parity hard for denoise/limiter.

**Hook:** `clipcraft/src/lib/audioPreview/` (future) consumes `a1Effects[]` + catalog WA node mapping.

---

## 7. Tests

| Test | |
|------|---|
| `.prj` round-trip `a1Effects` | TS |
| `segment_audio_filter` with one enabled placeholder does not break export | Rust |
| `a1_mix_audio_filter_chain` inserts fragment between volume and adelay | Rust assert substring |
| Catalog unknown `kind` → export error with clip id | Rust/TS validation |

---

## 8. Suggested branch & PR

| Item | Value |
|------|-------|
| Branch | `cursor/a1-effects-foundation-8a33` |
| BUILD | **B-AU-00** |
| Docs | Update `FEATURES.md` checkbox; link [`AUDIO_EFFECTS_PACKAGES.md`](../AUDIO_EFFECTS_PACKAGES.md) |

**Soft dependency:** Wave 3 save/export SE — recommended before encouraging heavy stacks.

---

## 9. File checklist

| Path | Change |
|------|--------|
| `clipcraft/src/types.ts` | `A1EffectInstance`, extend clips |
| `clipcraft/src/oseproj.ts` | Serialize/deserialize |
| `clipcraft/src/clip-schema.ts` | Export wire types |
| `clipcraft/src/lib/exportBuild.ts` | Map effects to wire |
| `clipcraft/src/components/inspector/InspectorAudioEffectsTab.tsx` | New |
| `clipcraft/src/components/layout/InspectorPanel.tsx` | Tab |
| `clipcraft/src-tauri/src/ffmpeg.rs` | Wire struct + `a1_audio_effects_filter_fragment` |
| `docs/research/AUDIO_EFFECTS_PACKAGES.md` | Mark Pack 0 implementation ref |