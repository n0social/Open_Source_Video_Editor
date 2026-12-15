# Research: Timeline transitions (V1.14+)

**Branch:** `cursor/research-transitions-8a33`  
**Status:** Research (no implementation)  
**Last updated:** 2026-12-13  
**Audience:** Editor model (S3), export (S6), UI (S2/S9)

**Companion docs:** [`FEATURES.md`](../FEATURES.md) (V1.14 bullets) · [`BUILDSET.md`](../BUILDSET.md) (`B-1.14-*`) · [`FFMPEG.md`](../FFMPEG.md) · [`CLIPCRAFT_PRODUCT_SPEC.md`](../CLIPCRAFT_PRODUCT_SPEC.md)

---

## 1. Summary

RenderEdit Studio V1.14 ships **one** transition type on V1: **cross dissolve** (video + matched audio crossfade), default **12 frames**, duration adjustable on the timeline. Export uses FFmpeg **`xfade`** (video) and **`acrossfade`** (audio). Wipes, dips, and a transition library are **out of scope** for V1.14 but documented here so V2 / post–V1.20 work does not fight the first data model.

Today’s export path (**per-clip segments → `concat` demuxer → copy/remux**) has **no overlap** between clips. Any dissolve requires **re-timing**: the tail of clip *A* and the head of clip *B* must be decoded **concurrently** for `duration` seconds. That is the main engineering shift for `B-1.14-02`.

---

## 2. Transition taxonomy

| Type | User-facing name | Typical use | FFmpeg `xfade` name (video) | V1.14 scope |
|------|------------------|-------------|------------------------------|-------------|
| **Cross dissolve** | Cross dissolve / dissolve | Default between two shots | `fade` (default) or `dissolve` | **Yes** — only shipped transition |
| **Dip to black** | Dip to color / fade to black | Scene break, end of act | `fadeblack` (dip through black) | No — note for library |
| **Dip to white** | Fade to white | Flashback, stylized beat | `fadewhite` | No |
| **Wipe** | Wipe left/right/up/down | Hard graphic cut | `wipeleft`, `wiperight`, `wipeup`, `wipedown` | No |
| **Slide / push** | Slide clips | Motion graphics feel | `slideleft`, `slideright`, … | No |
| **Shape** | Circle, radial, iris | Classic TV transitions | `circleopen`, `radial`, … | No |

**Semantic distinction (editor UX):**

- **Cross dissolve** — both pictures are **visible at once** (opacity blend). Timeline **shortens** by the overlap: sequence length = sum(clip durations) − sum(transition durations).
- **Dip (to black/white)** — middle state is **solid color**, not a blend of A and B. Still implemented with `xfade` `fadeblack`/`fadewhite` in FFmpeg, but preview may want a single-track “flash” treatment; export graph is the same family as dissolve.
- **Wipe** — boundary moves across frame; **no** true dip. Requires full video overlap like dissolve; audio usually **crossfades** anyway unless artist ducks.

**Audio:** V1.14 matches **cross dissolve** only — use **`acrossfade`** with the same `duration` as video `xfade`. Dips often use **equal-power fade out → silence → fade in** (`afade` chains); wipes usually still **crossfade** dialogue/ambience under the wipe.

---

## 3. Timeline UX — Premiere Pro vs DaVinci Resolve

RenderEdit Studio mockup already shows a **“Fade”** block straddling a cut (`docs/images/mockup-source.html`). V1.14 should feel familiar to both references without adopting their full libraries.

### 3.1 Adobe Premiere Pro (simplified mental model)

| Aspect | Behavior | RenderEdit Studio takeaway |
|--------|----------|-------------------|
| Placement | Drag **Video Transitions → Dissolve → Cross Dissolve** onto **edit point** between adjacent clips | **Transitions** tab + “Add crossfade” on selected cut (`B-1.14-03`) |
| Default length | Preference-based (often ~1 s); red bar between clips | **12 frames** at **sequence fps** (`FEATURES.md`; fps from V1.13) |
| Resize | Drag transition **edge**; center fixed on cut | `B-1.14-04` — boundary drag updates duration |
| Trim interaction | Shortening a clip can **remove** or **warn** if transition no longer fits | Need min(clip A tail, clip B head) ≥ transition duration |
| Audio | “Crossfade” clip audio unless excluded | **Mandatory** matched crossfade in V1.14 (`B-1.14-02`) |

Premiere keeps transitions as **objects on the edit**, not inside either clip — good fit for a small JSON `Transition { afterClipId, durationFrames, type }` edge model.

### 3.2 DaVinci Resolve (Edit page)

| Aspect | Behavior | RenderEdit Studio takeaway |
|--------|----------|-------------------|
| Placement | **Effects** → Video Transitions → drag to **center handle** on cut | Same as mockup center-weighted block |
| Duration | Inspector + drag handles on timeline | Inspector numeric field can follow in V1.14+ polish |
| Library | Large categorized library | V1.14: **no library store** — single crossfade (`FEATURES.md`) |
| Audio crossfade | Often automatic when video transition applied | Document as requirement, not optional |

Resolve’s **transition centered on the cut** matches the mockup width ~ overlap region. Avoid Resolve’s multi-page workflow; keep everything on the main Edit timeline.

### 3.3 RenderEdit Studio UX decisions (recommended)

1. **One transition per adjacent pair** on V1 (no stacked transitions).
2. **Selection:** clicking the fade block selects the transition; inspector shows duration (frames + seconds).
3. **Snapping (V1.4):** transition edges snap to frame grid at sequence fps.
4. **Playback:** program monitor must **preview dissolve** (CPU/GPU blend in app) — export fidelity is FFmpeg; preview can approximate with opacity if full GL path is deferred.
5. **Ripple / trim suite (V1.6+):** research assumes transitions **move with edits**; ripping the cut should preserve transition duration unless clips become too short.

---

## 4. FFmpeg — `xfade`, cuts, and export graphs

Current Rust export (`clipcraft/src-tauri/src/ffmpeg.rs`): trim each clip → encode segment MP4 → **`concat` demuxer** with `-c copy`. **Hard cuts only.**

### 4.1 Video: `xfade` filter

- **Inputs:** two decoded video streams (same size / pixel format after scale/pad).
- **Key options:** `transition`, `duration`, `offset`.
- **`offset`:** time in the **first** input where the transition **starts** (typically `duration_A − transition_duration` when both full segments are fed).
- **Chaining N clips:** either build one `filter_complex` with chained `xfade` labels, or iteratively merge pairwise into a temp file. Pairwise is simpler to debug; single graph is fewer generations.

Example mental model for clips A (10 s) and B (8 s), 0.5 s dissolve:

```text
[0:v]trim=...,setpts=...[a];
[1:v]trim=...,setpts=...[b];
[a][b]xfade=transition=fade:duration=0.5:offset=9.5[vout]
```

**Resolution / fps:** V1.13 sequence settings should drive **scale+pad** to sequence size and **`fps`** filter before `xfade`. Mismatched inputs cause `xfade` failure.

**Transition name for V1.14:** `transition=fade` (default crossfade). `dissolve` is a separate FFmpeg preset; pick one and document in export code comments.

### 4.2 Audio: `acrossfade` vs hard cut

- **`acrossfade`** — overlaps tails of two audio streams; options `d` (duration), `overlap` (default true), curves `curve1`/`curve2`.
- Pair with the same overlap window as video.
- If a clip has **no audio**, insert **`anullsrc`** or silence segment for that input so `acrossfade` still runs (duration-matched).

Alternative for dips (not V1.14): `afade=t=out` on A → silence gap → `afade=t=in` on B.

### 4.3 “Cut” approaches (when not to use `xfade`)

| Approach | When | Pros | Cons |
|----------|------|------|------|
| **`concat` demuxer** (current) | No transitions, same codec params | Fast, `-c copy` | No overlap, no dissolve |
| **`concat` filter** | Re-encode uniform timeline | One graph | Still no dissolve without overlap |
| **Pairwise `xfade` + `acrossfade`** | V1.14 dissolves | Matches NLE semantics | Re-encode; careful offset math |
| **`tblend` / `overlay` + opacity** | Custom dissolves | Flexible | More complex than `xfade` |

**Recommendation for `B-1.14-02`:** branch export planner:

1. If **no transitions** → keep existing segment + concat path (performance).
2. If **any transition** → build **filter_complex** path (or pairwise merge) with `xfade`/`acrossfade`; always re-encode affected join (and likely full output for simplicity in V1.14).

### 4.4 Progress and phases

Align with existing `ExportProgress` phases (`segments`, `concat`, `done`):

- Add e.g. **`transitions`** when merging with `xfade` (“Blending clip 2 of 5”).
- Longer CPU time than concat-copy — set user expectation in export dialog.

### 4.5 Version / portability

`xfade` and the transition enum require **recent FFmpeg** (bundling in **B-1.20-01** should pin a build that lists ≥ `fadeblack` / wipes). Document minimum version in `FFMPEG.md` when implementation lands.

---

## 5. Offline editor scope

From [`CLIPCRAFT_PRODUCT_SPEC.md`](../CLIPCRAFT_PRODUCT_SPEC.md) and [`FEATURES.md`](../FEATURES.md):

| In scope (V1.14) | Out of scope (later) |
|------------------|----------------------|
| Cross dissolve on **V1** between **adjacent** clips | Transition **library** UI / presets store |
| Audio crossfade **linked** to video dissolve | Dips, wipes, slides on timeline |
| Resize duration on timeline | Transitions on **V2** (arrives V1.16) — design model now, ship after compositing |
| Transitions tab (add crossfade) | GPU effect stacks, keyframed transition parameters |
| Export reflects dissolves | Real-time preview identical to FFmpeg for every wipe type |

**Dependencies that must land before or with V1.14:**

- **V1.13** — sequence **fps** and resolution (12-frame default, scale for `xfade`).
- **V1.7+** — separate **A1** track: policy needed — V1.14 FEATURES says audio crossfade **matched to video dissolve** on the **cut**. For linked clip audio, use embedded audio streams in export graph; when audio is detached to A1, crossfade the **A1** regions under the same time range (follow-up task; call out as risk).

**Preview:** Offline app (Tauri) should not depend on cloud. Browser dev mode may show a placeholder for dissolve preview until playback engine implements blend.

---

## 6. BUILDSET alignment

| Build ID | Type | Task | Research notes |
|----------|------|------|----------------|
| **B-1.14-01** | FE | Cross dissolve object between clips | Edge record: `id`, `leadingClipId`, `trailingClipId`, `durationFrames`, `type: CrossDissolve`. Timeline layout: overlap width = `duration × pxPerSec`. |
| **B-1.14-02** | RS | FFmpeg `xfade` + `acrossfade` on export | Split planner: concat path vs filter graph; offset math; silent audio padding; sequence fps/size. |
| **B-1.14-03** | UI | Transitions tab: add crossfade | Mirror Premiere/Resolve: select cut or two clips → add. Disable if gap or not adjacent. |
| **B-1.14-04** | FE | Resize transition duration on timeline | Drag handles; clamp to available media on both sides; persist in project JSON (S5). |

**Workstreams:** S3 (model), S6 (export), S7 (audio crossfade), S9 (compositing/dissolves), S2 (Transitions tab mockup row in BUILDSET UI map).

**Explicit non-goals in BUILDSET / FEATURES:**

- “No transition library store in V1.14 — crossfade only.”
- Post–V1.20: “transition library” → future `BUILDSET-V2.md` when V1.10 ships (`BUILDSET.md`).

---

## 7. Implementation phases (suggested)

| Phase | Deliverable | Deps |
|-------|-------------|------|
| **0. Data model** | `Transition` in project schema; timeline duration includes overlap subtraction | S5 project save (V1.2+) |
| **1. UI shell** | Fade block render + selection; Transitions tab stub | S2 mockup, `B-1.14-03` |
| **2. Edit ops** | Add/remove crossfade; default 12 frames; resize handles | `B-1.14-01`, `B-1.14-04` |
| **3. Export** | Two-clip proof: `xfade` + `acrossfade`; then N-clip chain | `B-1.14-02` |
| **4. Playback** | Program monitor crossfade approximation at edit points | S4 |
| **5. Hardening** | Mixed audio presence, fps/size conform, edge cases with trim/split | V1.6–V1.13 features |

Do **phase 3** early as a **CLI spike** in Rust tests (even before polish UI) to validate FFmpeg graphs on sample media.

---

## 8. Pitfalls and open questions

### 8.1 Audio crossfade (highest risk)

| Pitfall | Mitigation |
|---------|------------|
| Video dissolves but audio **hard cuts** | Single export planner owns both filters; never concat-copy across a transition boundary. |
| **One clip silent** | Generate silence (`anullsrc`) for missing stream; match sample rate/channels to sequence (e.g. 48 kHz stereo). |
| **Sample rate / channel mismatch** | `aresample` + `aformat` before `acrossfade`. |
| **A1 detached** (V1.7+) | Crossfade **program audio** from correct tracks; linked vs detached rules TBD in FEATURES follow-up. |
| **Loudness jump** | `acrossfade` curves default to `tri`; consider `qsin`/`hsin` for perceptual match (optional). |
| **Offset drift** | Use **rational frame math** from sequence fps; avoid float seconds accumulation over many joins. |

### 8.2 Video / timing

| Pitfall | Mitigation |
|---------|------------|
| Transition longer than either clip handle | UI clamp + validation on export. |
| **Split** clip under a transition | Define whether transition attaches to clip IDs or timeline time; prefer immutable edge between specific clip instances. |
| **Compact** export scales to 720p | Apply scale **before** `xfade`; all segments same geometry in graph. |
| **Concat-copy** habit | Guardrail: if `transitions.length > 0`, disable copy-only merge path. |

### 8.3 Preview vs export

| Pitfall | Mitigation |
|---------|------------|
| Browser preview cannot run FFmpeg | Document divergence; desktop preview uses in-app blend. |
| Heavy re-encode on scrub | Preview low-res proxy or opacity-only dissolve. |

### 8.4 Future types (dips / wipes)

- Store `type` enum in JSON now (`CrossDissolve` only) to avoid migration pain.
- Wipes need same overlap mechanics as dissolve; only FFmpeg `transition=` changes.
- Dip-to-black may need **audio duck** different from `acrossfade` — do not overload crossfade semantics.

---

## 9. References

- FFmpeg filters: `xfade` (video), `acrossfade` (audio), `afade` (dips) — `ffmpeg -h filter=xfade`, `ffmpeg -h filter=acrossfade`.
- Product: [`FEATURES.md` § V1.14](../FEATURES.md), [`BUILDSET.md` § V1.14](../BUILDSET.md).
- Current export implementation: `clipcraft/src-tauri/src/ffmpeg.rs` (`export_timeline`, segment + concat).
- UI target: fade block in [`images/mockup-source.html`](../images/mockup-source.html); BUILDSET mockup map “Fade transition block → V1.14”.

---

## 10. Decision log (research)

| Date | Decision |
|------|----------|
| 2026-12-13 | V1.14: cross dissolve only; FFmpeg `xfade` + `acrossfade`; keep concat path when no transitions. |
| 2026-12-13 | Default duration: 12 frames at sequence fps (not wall-clock seconds). |
| 2026-12-13 | Defer dips/wipes/library to post–V1.14; FFmpeg names documented for V2 planning. |