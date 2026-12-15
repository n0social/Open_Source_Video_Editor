# Audio Pack 0 — foundation

**Branch:** `cursor/audio-pack-0-8a33` · **Base:** `cursor/clipcraft-mvp-8a33`

## Shipped in Pack 0

- `a1Effects[]` + `a1EffectsSchema: 1` on V1 (linked bed) and A1 clips; `.prj` round-trip via `oseproj.ts`
- **Audio FX** inspector tab: reorderable stack shell (placeholder kind, no-op export)
- Export wire `a1_effects` on V1 bed (`ExportClip`) and A1 mix rows (`ExportA1MixClip`)
- `ffmpeg.rs`: `a1_audio_effects_filter_fragment` chained after gain in `segment_audio_filter` and `a1_mix_audio_filter_chain` (Pack 0 pass-through)
- Edit tab unchanged: gain / mute on `ClipAudioMix`

See [`AUDIO_EFFECTS_PACKAGES.md`](../AUDIO_EFFECTS_PACKAGES.md) for roadmap.
