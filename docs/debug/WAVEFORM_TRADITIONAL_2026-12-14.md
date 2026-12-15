# Traditional timeline waveforms (2026-12-14)

## A1 rendering

- **Source:** `ffmpeg_audio_peaks` decodes audio to mono f32le @ 16 kHz (`-vn -ac 1`).
- **Envelope:** Per bucket (4096 buckets / file): signed **min** and **max** sample (not abs-max only).
- **Cache:** `{app_cache}/audio_peaks/peaks_{hash}.bin` — hash includes `peaks_v2_minmax` (invalidates v1 single-max caches).
- **UI:** `WaveformStrip` resamples trimmed buckets to one vertical stroke per horizontal pixel (DAW-style symmetric trace).
- **Stereo:** Reference DAWs show L/R lanes; RenderEdit Studio has a **single A1 strip** — peaks use FFmpeg mono downmix. Separate L/R strips are future work (A2+).
- **Browser `npm run dev`:** No local path decode; placeholder stripe until Tauri build.