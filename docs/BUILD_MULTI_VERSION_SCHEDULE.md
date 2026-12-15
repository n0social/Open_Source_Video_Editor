# Multi-version build schedule (Sky wave)

**Integration branch:** `cursor/clipcraft-mvp-8a33` (mvp)  
**Companion docs:** [`BUILD_AGENT_ASSIGNMENTS.md`](./BUILD_AGENT_ASSIGNMENTS.md) · [`BUILDSET.md`](./BUILDSET.md) · [`BUILD_QUEUE.md`](./BUILD_QUEUE.md)

This document is the **coordinator schedule** for Wave 2+ after V1.1–V1.2 land on mvp. It reflects Sky’s requested ordering: **ship editing behavior first**; keep or defer **UI polish and tab chrome** until the underlying model and engines exist (tabs may stay disabled/stub until their version gate).

---

## Principles

| Rule | Detail |
|------|--------|
| **Functionality first** | Land FE/RS behavior and schema before enabling inspector tabs, badges, or “pretty” chrome. |
| **UI stubs OK** | Effects / Transitions / Templates tabs may remain stubbed until their gate versions; wire UI when the data model is real. |
| **One editor-core writer** | **At most one** agent touches `useEditor.ts`, undo/command stack, and trim/ripple/slip/slide engines at a time for the serial chain below. |
| **Bounded parallelism** | Second lanes only when paths are disjoint (e.g. **Group-Audio-D** on A1 row + Rust peaks while editor-core does V1.5–V1.6). |
| **Schema lead merges first** | Any clip/sequence/project JSON change: Lead lands types + migration stub before Workers on that version. |

---

## Sky wave (high level)

```text
SERIAL editor-core (one agent at a time)
  V1.3 → V1.4 → V1.5 → V1.6 → V1.9 → V1.10 → V1.11 → V1.12

PARALLEL after V1.4 undo (B-1.4-07)
  Group-Audio-D: V1.7 → V1.8   (may overlap V1.5+ editor-core)

AFTER trim suite + inspector train
  Group-Transitions-F: V1.14
  Group-Compositing-F: V1.16 → V1.15   (V2 track before titles — per BUILDSET)
  Agent-Effects (+ Rust): V1.17 → V1.18

SHIP lane
  V1.19 markers / export range
  V1.20 ship polish + tag   (Agent-Platform / release may run in parallel)

NON-BLOCKING product lanes
  Templates tab content     after V1.2 B-1.2-03 … B-1.2-07
  Effects tab + fx badges   after V1.14 (crossfade + inspector video live)
```

**V1.13** (sequence settings + inspector transform/video) and **Agent-Color** (**B-1.13-07**) sit **after V1.12** and **before V1.14** — see assignment table; they are not in the editor-core serial list but block Train F.

---

## Master schedule table

Branch names follow: `cursor/v{ver}{kebab-theme}-8a33` where `{ver}` drops the dot (e.g. V1.4 → `v14`, V1.10 → `v110`). Create the branch when the version starts; rebase to mvp before opening a train merge PR.

| Ver | Branch pattern | Agent role | Blocked by |
|-----|----------------|------------|------------|
| **V1.3** | `cursor/v13-shortcuts-8a33` | **Agent-Playback** (solo) | V1.2 on mvp (`B-1.2-01`) |
| **V1.4** | `cursor/v14-timeline-ux-8a33` | **Group-Timeline-C** — Lead **Agent-Editor-Core** (undo **B-1.4-07**, snap, trim handles); W-B **Agent-Timeline-UX**; W-C **Agent-Rust-Media** (thumbnails) | V1.3 |
| **V1.5** | `cursor/v15-delete-modes-8a33` | **Agent-Editor-Core** (solo) | **B-1.4-07** undo |
| **V1.6** | `cursor/v16-ripple-trim-8a33` | **Agent-Editor-Core** (solo) | V1.4 trim handles (**B-1.4-03**) |
| **V1.7** | `cursor/v17-audio-fundamentals-8a33` | **Group-Audio-D** — Lead **Agent-Schema** (A1 model); W-B **Agent-Audio**; W-C **Agent-Rust-Media** (peaks) | **B-1.4-07** undo (Sky: start after V1.4 undo; not blocked on V1.5–V1.6) |
| **V1.8** | `cursor/v18-audio-levels-8a33` | **Group-Audio-D** — Lead **Agent-Inspector**; W-B **Agent-Playback** (meters); W-C **Agent-Rust-Media** (normalize) | V1.7 |
| **V1.9** | `cursor/v19-replace-edit-8a33` | **Agent-Editor-Core** (solo) | V1.1 I/O, V1.6 ripple trim |
| **V1.10** | `cursor/v110-rolling-split-8a33` | **Agent-Trim-Suite** (solo; coordinate hot files with Editor-Core) | V1.6, V1.7 (split A/V) |
| **V1.11** | `cursor/v111-slip-8a33` | **Agent-Trim-Suite** (solo) | V1.6 engine |
| **V1.12** | `cursor/v112-slide-8a33` | **Agent-Trim-Suite** (solo) | V1.11 patterns |
| **V1.13** | `cursor/v113-sequence-inspector-8a33` | **Group-Inspector-E** — Lead **Agent-Schema**; W-B **Agent-Inspector**; W-C **Agent-Rust-Media** (rotation read) | V1.12 |
| **V1.13 color** | `cursor/v113-color-edit-tab-8a33` | **Agent-Color** (solo) | Group-Inspector-E schema lead merged |
| **V1.14** | `cursor/v114-transitions-8a33` | **Group-Transitions-F** — Lead **Agent-Editor-Core** (dissolve model); W-B **Agent-Transitions**; W-C **Agent-Rust-Media** (xfade) | V1.13 sequence |
| **V1.16** | `cursor/v116-v2-track-8a33` | **Group-Compositing-F** — Lead **Agent-Schema**; W-B track headers; W-C overlay export | V1.14 (compositing train); **ship before V1.15** per BUILDSET |
| **V1.15** | `cursor/v115-titles-8a33` | **Group-Compositing-F** — Lead **Agent-Schema** (text clip); W-B T-tool UI; W-C drawtext RS | **V1.16-01** (V2 track model) |
| **V1.17** | `cursor/v117-pip-8a33` | **Agent-Effects** + **Agent-Rust-Media** | V1.16, **B-1.13-06** opacity/transform |
| **V1.18** | `cursor/v118-speed-8a33` | **Agent-Effects** (FE) + **Agent-Rust-Media** (setpts/atempo) | V1.13 rotation optional **B-1.18-04** |
| **V1.19** | `cursor/v119-markers-range-8a33` | **Agent-Editor-Core** (markers) + **Agent-Rust-Media** (range export) | V1.18 |
| **V1.20** | `cursor/v120-ship-polish-8a33` | **Group-Release-G** — Lead **Agent-Platform**; W-B **Agent-FE-Polish**; W-C **Agent-Rust-Media** (HW encode). **Platform / B-0-02 / bundle work may parallelize** | V1.19, **B-0-02** artifact path |
| **Templates** | `cursor/templates-post-v12-8a33` | **Agent-Templates** (solo) | **B-1.2-03** recent · **B-1.2-04** relink · **B-1.2-05** autosave · **B-1.2-06** new/close · **B-1.2-07** title in chrome (non-blocking vs trains C–G) |
| **Effects tab** | `cursor/effects-tab-v1-8a33` | **Agent-Effects** (solo) | **V1.14** crossfade + V1.13 inspector video live; `docs/research/effects.md` |

---

## Lane diagram (coordinator view)

```mermaid
flowchart TB
  subgraph serial["Serial editor-core + playback entry"]
    V13[V1.3 Playback]
    V14[V1.4 Timeline + undo]
    V15[V1.5 Delete]
    V16[V1.6 Ripple trim]
    V19[V1.9 Replace]
    V110[V1.10 Rolling/split]
    V111[V1.11 Slip]
    V112[V1.12 Slide]
    V13 --> V14 --> V15 --> V16 --> V19 --> V110 --> V111 --> V112
  end

  subgraph audio["Group-Audio-D (parallel after undo)"]
    V17[V1.7 A1 waveforms]
    V18[V1.8 Gain/meters]
    V17 --> V18
  end

  V14 -->|"B-1.4-07 landed"| V17

  V112 --> V113[V1.13 Inspector]
  V113 --> V114[V1.14 Transitions F]
  V114 --> V116[V1.16 V2]
  V116 --> V115[V1.15 Titles]
  V115 --> V117[V1.17 PiP]
  V117 --> V118[V1.18 Speed]
  V118 --> V119[V1.19 Markers]
  V119 --> V120[V1.20 Ship]

  V114 -.-> FX[Effects tab after V1.14]
  V12gate[V1.2-03…07 on mvp] -.-> TPL[Templates tab]
```

---

## Explicit Sky placements

| Topic | When | Owner | UI note |
|-------|------|--------|---------|
| **Transitions** | **V1.14** | **Group-Transitions-F** | Enable Transitions tab when dissolve model + RS xfade exist; no full library in V1.14 |
| **Compositing order** | **V1.16 then V1.15** | **Group-Compositing-F** | V2 track schema before text/titles (**BUILDSET** deps) |
| **PiP / speed** | **V1.17–V1.18** | **Agent-Effects** + Rust | Pipeline-order owner across export graph |
| **Markers / ship** | **V1.19–V1.20** | Editor-Core + **Group-Release-G** | V1.20: platform parallel OK |
| **Templates** | After **B-1.2-03 … B-1.2-07** | **Agent-Templates** | Stub since V1.0; content does not block editor trains |
| **Effects tab** | After **V1.14** | **Agent-Effects** | Fx badges / filter stack UI after crossfade milestone |

---

## Coordinator merge trains (reference)

| Train | Versions | Merge agent |
|-------|----------|-------------|
| B | V1.1–V1.3 | Coordinator-Train-B |
| C | V1.4–V1.6 | Coordinator-Train-C |
| D | V1.7–V1.10 | Coordinator-Train-D |
| E | V1.11–V1.13 (+ Color solo) | Coordinator-Train-E |
| F | V1.14–V1.18 (V1.16 before V1.15 in branch order) | Coordinator-Train-F |
| G | V1.19–V1.20 | Coordinator-Train-G |

Merge feature branches → `cursor/clipcraft-mvp-8a33` **one version at a time** inside each train unless a Sky-parallel lane (audio, platform, templates, effects tab) is explicitly disjoint.

---

*Docs only. Update when [`BUILD_QUEUE.md`](./BUILD_QUEUE.md) checkboxes land or BUILDSET **Status** changes.*