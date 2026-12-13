# ClipCraft — Product & Feature Specification

**Status:** Living document · **Last updated:** 2026-12-12  
**Audience:** Contributors, designers, and anyone evaluating what we are building  
**Codename / app name:** ClipCraft (repo: [Open_Source_Video_Editor](https://github.com/n0social/Open_Source_Video_Editor))

---

## 1. Product vision

ClipCraft is a **downloadable, open-source desktop video editor** for people who need something that is:

- **Easy to learn** — fewer panels and modes than pro suites, obvious next steps for common tasks
- **Lightweight** — modest RAM/CPU use, fast to launch, no bundled bloatware
- **Fully offline** — no account, no cloud upload, no “phone home” for core editing
- **Clean output** — **no ads, no watermarks**, ever, on exports
- **Cross-platform** — Windows, macOS, and Linux installable builds

The north star: *“Import → arrange → slice → export” in minutes*, not hours of tutorials.

---

## 2. Design direction (look & feel)

### 2.1 Reference mix

| Reference | What we borrow | What we deliberately avoid |
|-----------|----------------|----------------------------|
| **DaVinci Resolve** | Professional **layout grammar**: viewer on top or left, **timeline as the hero** at the bottom, dark workspace, clear separation between monitor and tracks, subtle panel chrome | Color page, Fusion, Fairlight depth; multi-page workflow; dense node UI |
| **Adobe Premiere Pro** | **Simplified editing metaphor**: single primary timeline, familiar transport (JKL-style later), clip-focused inspector, friendly import/export affordances | Subscription cues, Creative Cloud integration, overwhelming effect libraries in v1 |

**ClipCraft flavor:** Resolve’s **gravitas and structure**, Premiere’s **approachability** — one main Edit experience, no page-switching.

### 2.2 Layout (target)

```
┌──────────────────────────────────────────────────────────────────────────┐
│  App menu / quick actions (Import · Slice · Export)          [status]   │
├────────────────────────────────────┬───────────────────────────────────┤
│                                    │  Inspector / clip properties      │
│         Program monitor            │  (trim, duration, reorder)       │
│         (preview + transport)      │                                   │
│                                    │                                   │
├────────────────────────────────────┴───────────────────────────────────┤
│  Timeline (video track v1; audio follows video in v1)                  │
│  [ clip ][ clip ][ clip ]  ▼ playhead                                    │
├──────────────────────────────────────────────────────────────────────────┤
│  Optional: thin status bar (timecode, export progress, FFmpeg hint)      │
└──────────────────────────────────────────────────────────────────────────┘
```

- **Monitor:** Large, minimal bezel; timecode beside transport scrubber.
- **Timeline:** Horizontal clips as blocks; selected clip uses accent border (blue family).
- **Inspector:** Numeric trim in/out, split, delete, nudge order — no modal-heavy workflows for basics.

### 2.3 Color palette — **owner input required**

Implementation is **paused** until Sky confirms final tokens. The target aesthetic is **greyscale workspace + blue accents** (selection, primary buttons, playhead optional accent).

Fill in this table (hex or OKLCH). Suggested roles are fixed; values are TBD.

| Token | Role | Resolve-ish feel | Premiere-ish feel | **Your value** |
|-------|------|------------------|-------------------|----------------|
| `bg-app` | Main window background | Deep charcoal | Neutral dark grey | _pending_ |
| `bg-panel` | Side panels, timeline chrome | Slightly lifted panel | Flat panel grey | _pending_ |
| `bg-monitor` | Letterbox area behind video | Near-black | Dark matte | _pending_ |
| `border-subtle` | Dividers, track edges | Low-contrast line | Hairline grey | _pending_ |
| `text-primary` | Labels, clip names | High contrast off-white | Soft white | _pending_ |
| `text-muted` | Hints, secondary labels | Blue-grey muted | Mid grey | _pending_ |
| `accent-blue` | Primary actions, selection ring | Cool blue highlight | Premiere-like blue | _pending_ |
| `accent-blue-hover` | Button hover | Brighter blue | Slightly lighter | _pending_ |
| `accent-blue-pressed` | Active press state | Deeper blue | Saturated | _pending_ |
| `danger` | Destructive (delete clip) | Muted red | Standard warn red | _pending_ |
| `playhead` | Playhead line / handle | Yellow (Resolve) or **blue** (our palette) | Red optional — **pick one** | _pending_ |
| `clip-fill` | Default clip block | Desaturated blue-grey | Grey block | _pending_ |
| `clip-selected` | Selected clip | Accent border + fill shift | Blue outline | _pending_ |

**Typography (proposed, confirm with palette):**

- UI: system UI stack (`Segoe UI`, `SF Pro`, `Inter`, `system-ui`) for native feel and small install size.
- Timecode: tabular figures, 12–13px in transport; 11px muted in timeline.

**Motion (proposed):**

- Subtle only: 120–180ms panel focus, no flashy transitions.
- Export progress: deterministic text + optional thin progress bar (no fake percentages from FFmpeg unless parsed).

**Accessibility:**

- WCAG AA contrast for text on `bg-panel` and `bg-app`.
- Keyboard focus rings using `accent-blue` (not removed for aesthetics).
- Slice/split and export must be reachable via keyboard shortcuts (see §5).

Once you paste your palette, we will codify it as CSS variables in `clipcraft/src/styles/tokens.css` (or equivalent) and align all components.

---

## 3. Core user stories (v1)

1. As an editor, I **import** MP4/MOV/MKV/WebM from disk and see them on the timeline without uploading anywhere.
2. I **preview** the sequence in the monitor and scrub with the playhead.
3. I **slice** (split) a clip at the playhead to remove mistakes or isolate sections.
4. I **trim** clip in/out points in the inspector for fine control.
5. I **reorder** clips by moving them earlier/later on the timeline.
6. I **export** a single MP4 file with a quality preset I understand (High / Balanced / Compact).
7. I can use the app **on a plane** — no network required after install (FFmpeg bundled or documented one-time install).

---

## 4. Feature specification

Features are grouped by **release phase**. “v1.0” is the first public downloadable build worth recommending to friends.

### 4.1 v1.0 — MVP (must ship)

#### Media & project

| Feature | Description | Acceptance criteria |
|---------|-------------|---------------------|
| **Local import** | File picker for video files | Multi-select import; unsupported formats show clear error |
| **Media probe** | Duration, resolution, audio presence | Shown in inspector; drives default trim out |
| **No project file required** | Session is in-memory | Optional “save project” is **v1.1**; v1.0 can relaunch fresh |
| **Offline-only core** | No analytics, ads, or watermark | Network not used for edit/export path |

#### Timeline & editing

| Feature | Description | Acceptance criteria |
|---------|-------------|---------------------|
| **Single video track (v1)** | Clips play in order | Total duration = sum of trimmed clip lengths |
| **Clip selection** | Click clip on timeline | Inspector shows trim handles |
| **Trim in / trim out** | Seconds-based in inspector | Cannot set out ≤ in; min clip length ~0.1s |
| **Slice / split at playhead** | Cut one clip into two at playhead | Only when playhead is strictly inside clip (not on edges) |
| **Delete clip** | Remove from sequence | Does not delete source file on disk |
| **Reorder clips** | Move earlier / later | Order reflected in preview sequence and export |
| **Playhead scrub** | Drag on timeline or transport slider | Monitor shows correct frame (within keyframe limits for preview) |
| **Transport** | Play / pause | Stops at sequence end; switching clips updates monitor |

#### Preview (monitor)

| Feature | Description | Acceptance criteria |
|---------|-------------|---------------------|
| **Program monitor** | Shows current frame under playhead | Aspect-fit letterboxing on `bg-monitor` |
| **Timecode display** | Current / total | Format `m:ss.xx` or `h:mm:ss` for long forms |

#### Export

| Feature | Description | Acceptance criteria |
|---------|-------------|---------------------|
| **Export to MP4** | Save dialog, user-chosen path | File plays in VLC/QuickTime |
| **Quality presets** | High, Balanced, Compact | Documented CRF/scale behavior (Compact ≈ 720p cap) |
| **Progress feedback** | Phase + segment count | User sees “Rendering segment N of M” and “Merging…” |
| **Single active export** | No parallel exports | Second export blocked with message |

#### Platform & packaging

| Feature | Description | Acceptance criteria |
|---------|-------------|---------------------|
| **Desktop shell** | Tauri-based app | Smaller than Electron-class editors |
| **FFmpeg dependency** | Encode/decode/probe | **Preferred:** bundle FFmpeg in installers; **fallback:** detect PATH + setup guide |
| **GitHub Releases** | Signed-ish community builds | `.msi` / `.dmg` / `.AppImage` or `.deb` as CI allows |

#### Non-goals for v1.0

- Multi-track video stacking, PiP, transitions, titles, color grading, audio meters, keyframes, stabilization, AI tools, collaboration.

---

### 4.2 v1.1 — Quality of life (soon after MVP)

| Feature | Description |
|---------|-------------|
| **Save / open project** | JSON project file: clip list, trims, order, not duplicate media |
| **Undo / redo** | Timeline operations (split, trim, delete, reorder) |
| **Keyboard shortcuts** | See §5 |
| **Snap playhead** | Optional snap to clip edges |
| **Zoom timeline** | Horizontal zoom for long projects |
| **Drag trim handles** | Visual in/out on timeline blocks |
| **Audio-only import** | WAV/MP3 on audio track (when multi-track lands) |
| **Export range** | In/out on timeline for partial export |

---

### 4.3 v1.2 — Broader compatibility

| Feature | Description |
|---------|-------------|
| **Separate audio track** | A1 under V1; unlink clip audio (advanced) |
| **Mute / gain** | Simple per-clip volume |
| **Rotation / basic fix** | 90° rotate export |
| **Hardware encode** | Optional NVENC/VideoToolbox where available |
| **Batch export** | Queue multiple presets (stretch) |

---

### 4.4 v2.0 — “Still simple” pro touches

| Feature | Description |
|---------|-------------|
| **Transitions** | Crossfade only (duration slider) |
| **Text titles** | One font, safe margins |
| **Secondary video track** | Simple overlay with position preset |
| **Proxy workflow** | Optional low-res proxies for 4K laptops |
| **Plugin boundary** | FFmpeg filter presets, not arbitrary scripting |

---

## 5. Interaction details — slicing & editing

### 5.1 Slice (split) semantics

- **Trigger:** Toolbar “Slice” button, inspector “Split at playhead”, shortcut **`S`** (proposed).
- **Precondition:** Playhead time *t* satisfies `clip.trimIn + ε < t_source < clip.trimOut - ε` where *t_source* maps from timeline to source time.
- **Result:** One clip becomes two adjacent clips on the timeline:
  - Left: same source, `trimIn` unchanged, `trimOut = split point`
  - Right: same source, `trimIn = split point`, `trimOut` unchanged
- **Selection after split:** Right-hand segment selected (Premiere-like) — confirm if you prefer left.
- **Edge case:** Split with playhead on gap between clips → no-op + subtle toast.

### 5.2 Trim semantics

- Inspector numeric fields (v1.0); drag handles (v1.1).
- Trimming does not alter source files; only export instructions change.

### 5.3 Reorder semantics

- v1.0: buttons “Move earlier / Move later”
- v1.1: drag-and-drop on timeline

---

## 6. Keyboard shortcuts (proposed)

| Action | Windows / Linux | macOS |
|--------|-----------------|-------|
| Play / pause | `Space` | `Space` |
| Slice at playhead | `S` | `S` |
| Delete clip | `Delete` | `Delete` / `Backspace` |
| Import | `Ctrl+I` | `Cmd+I` |
| Export | `Ctrl+M` | `Cmd+M` |
| Step back 1 frame | `←` | `←` |
| Step forward 1 frame | `→` | `→` |

(JKL shuttle in v1.1.)

---

## 7. Export pipeline (technical behavior)

Documented so expectations match FFmpeg reality:

1. **Per-clip segment:** For each timeline clip, FFmpeg extracts `[trimIn, trimOut)` with re-encode (H.264 + AAC) for reliable cuts (not stream-copy only).
2. **Concat:** Segments merged via concat demuxer; copy if compatible, else single re-encode pass.
3. **Presets:**

| Preset | Intent | Typical settings (subject to tuning) |
|--------|--------|--------------------------------------|
| High | Archival / YouTube | CRF ~18, medium preset |
| Balanced | Default sharing | CRF ~23, fast preset |
| Compact | Message / low bandwidth | CRF ~28, max width 1280 |

4. **No watermark filter** — export graph must not include overlay logos or text unless user adds titles (v2).

---

## 8. Architecture (implementation map)

| Layer | Choice | Notes |
|-------|--------|-------|
| UI | React + TypeScript | Component layout mirrors §2.2 |
| Shell | Tauri 2 | Native dialogs, smaller binary |
| Engine | FFmpeg / ffprobe | Offline encode/decode |
| State | In-memory editor reducer | Project file in v1.1 |

**Repo layout (current):** application lives in `/clipcraft` until we decide to hoist to repo root.

---

## 9. Open decisions (need Sky’s call)

1. **Final color tokens** — §2.3 table (blocking UI polish).
2. **Playhead color** — Resolve-yellow vs blue-accent playhead for brand consistency.
3. **Post-split selection** — left vs right segment.
4. **FFmpeg bundling** — ship in installer vs require user install with wizard.
5. **Project save in v1.0** — ship without save or slip a minimal `.clipcraft.json` into MVP.
6. **Public name** — ClipCraft vs tying to repo name Open Source Video Editor.

---

## 10. Success metrics (pragmatic)

- Cold launch to first import **< 5 seconds** on a mid-range laptop (target).
- Export a 5-minute 1080p Balanced video without mysterious failure; errors are human-readable.
- New user completes **import → slice → export** without reading docs (usability test).
- GitHub stars/issues reflect “finally, a simple offline editor” — qualitative goal.

---

## 11. Licensing & community

- **Application code:** MIT (proposed — confirm for repo).
- **FFmpeg:** LGPL/GPL depending on build; document compliance in `THIRD_PARTY.md` when bundling.
- **Contributing:** CONTRIBUTING.md after v1.0 scaffold stabilizes.

---

## 12. What happens next

1. **Sky provides color palette** (complete §2.3 table — hex codes are enough).
2. We lock shortcuts and playhead color in §9.
3. Resume UI implementation: design tokens → monitor/timeline/inspector reskin → slice/export QA on all three OS targets.

---

*When you have the palette, reply with the hex values (or a small reference image), and we will plug them into the spec and continue coding against this document.*