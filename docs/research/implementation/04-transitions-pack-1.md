# 04 — Transitions Pack 1 (catalog UI + wipe / dip / iris)

**Depends on:** [03-transitions-pack-0.md](./03-transitions-pack-0.md) (Rust `transition_type` routing + dip audio)  
**Assessments:** [`../TRANSITIONS_DIFFICULTY_ASSESSMENT.md`](../TRANSITIONS_DIFFICULTY_ASSESSMENT.md) Pack 1 · [`../EFFECTS_DIFFICULTY_ASSESSMENT.md`](../EFFECTS_DIFFICULTY_ASSESSMENT.md) §6  
**Queue:** Post–V1.14 expansion (not a separate `BUILD_QUEUE` row yet — coordinate with coordinator before checking new FEATURES bullets)

---

## Scope

Ship **user-selectable** transition types on V1 cuts:

| Type | User label | FFmpeg `xfade` | Pack |
|------|------------|----------------|------|
| Cross dissolve | (default, shipped) | `fade` | baseline |
| Wipe | Left / Right / Up / Down | `wipeleft`, `wiperight`, `wipeup`, `wipedown` | **Pack 1** |
| Dip to black | Dip to black | `fadeblack` | **Pack 1** |
| Iris round | Iris open (close optional) | `circleopen` (`circleclose` later) | **Pack 1** |

**Out of Pack 1:** slide/push, radial, dip white, transition favorites grid (Pack 2 — see README #05).

---

## UI pattern: mirror effects catalog

Effects reference (copy UX patterns, not data model):

| Effects | Transitions analogue |
|---------|---------------------|
| `clipcraft/src/lib/effectCatalog.ts` | **New** `clipcraft/src/lib/transitionCatalog.ts` |
| `PACK1_EFFECT_CATALOG` + `EffectParamDef` | `TRANSITION_PACK1_CATALOG` entries: `id`, `label`, `wireType`, `xfadeKeyword`, `audioFamily` |
| `InspectorEffectsStack` add dropdown | Extend `InspectorTransitionsTab` — type dropdown + duration (existing) |
| Timeline FX badge | Timeline transition block label/icon by type (`TimelineChrome.tsx`) |

**Do not** merge transitions into `clip.effects[]` — remain `timeline.transitions[]` edge records ([`FEATURE_ROADMAP_POST_MVP.md`](../../FEATURE_ROADMAP_POST_MVP.md) §1 dependencies).

### Inspector surfaces

| File | Pack 1 work |
|------|-------------|
| `clipcraft/src/components/inspector/InspectorTransitionsTab.tsx` | Type `<select>` or segmented control; preview hint text |
| `clipcraft/src/components/layout/InspectorPanel.tsx` | Pass `onUpdateTransition` with `type` patch |
| `clipcraft/src/components/layout/TimelineChrome.tsx` | Render block style/label per type (color or icon) |

### Reducer / App

| File | Work |
|------|------|
| `clipcraft/src/App.tsx` | `UPDATE_TRANSITION` includes `type`; default new transitions `crossDissolve` |
| `clipcraft/src/oseproj.ts` | Serialize `type`; migrate missing → `crossDissolve` |

---

## Catalog entries (suggested)

Static table in `transitionCatalog.ts` (no code in this doc — field names only):

| Catalog key | `type` enum value | Direction param | Inspector notes |
|-------------|-------------------|-----------------|-----------------|
| `crossDissolve` | `crossDissolve` | — | Default 12 frames |
| `wipeLeft` | `wipeLeft` | — | Single entry per direction (4 rows) |
| `dipToBlack` | `dipToBlack` | — | Show audio policy tooltip |
| `irisOpen` | `irisOpen` | — | `circleopen`; defer center offset |

Optional phase 1.5: one `wipe` entry + direction sub-select (maps to 4 FFmpeg keywords).

---

## Per-transition audio policy table

Implementer-facing — must match Pack 0 Rust planner:

| Transition | Video | Audio export | Program preview (phase) |
|------------|-------|--------------|-------------------------|
| Cross dissolve | `xfade=fade` | `acrossfade` (tri/tri) | Opacity blend (partial today) |
| Wipe L/R/U/D | `xfade=wipe*` | `acrossfade` | CSS `clip-path` animate over overlap |
| Dip to black | `xfade=fadeblack` | `afade` out/in (not acrossfade-only) | Brightness dip on both layers |
| Iris open | `xfade=circleopen` | `acrossfade` | Radial `clip-path` or canvas mask (defer high fidelity) |

Document in [`FEATURES.md`](../../FEATURES.md) V1.14+ subsection when Pack 1 ships.

---

## Export path (after Pack 0)

| Step | Path |
|------|------|
| User picks type in inspector | `InspectorTransitionsTab` |
| Stored on `TimelineTransition` | `types.ts` / project JSON |
| Export map | `tauri.ts` sends `transition_type: t.type` |
| Rust | `transition_type_to_xfade_name` + audio family branch |

No change to overlap layout in `transitions.ts` — wipes/dips share dissolve overlap model.

---

## Playback preview (Pack 1 acceptable quality)

Per [`TRANSITIONS_DIFFICULTY_ASSESSMENT.md`](../TRANSITIONS_DIFFICULTY_ASSESSMENT.md) §8:

| Priority | Approach |
|----------|----------|
| P0 | Export-accurate (user trusts MP4) |
| P1 | Cross dissolve + wipe approximations during overlap window |
| P2 | Iris canvas/WebGL |

Show **“Preview approximate”** in inspector for non-dissolve types until P2.

**Program monitor touch:** May need transition-aware compositor when playhead sits in overlap region (today: clip-at-time sampling). Files: `ProgramMonitor.tsx`, possibly `lib/programContext.ts` (if exists) or transition overlap helper from `buildV1TimelineLayout`.

---

## Tests & acceptance

| Check | Method |
|-------|--------|
| Type round-trip `.prj` | Save/open project with wipe + dip |
| Export video | Manual golden clip; CI Rust strings from Pack 0 |
| Dip audio | Listen for bleed under black; compare to acrossfade baseline |
| Adjacent trim | Transition survives ripple if clips still adjacent (`transitions.ts` validators) |
| Inspector | Cannot select type when no transition selected |

---

## PR scope & risks

### Suggested PRs

| PR | Content |
|----|---------|
| **T1-UI** | `transitionCatalog.ts` + inspector dropdown + timeline labels |
| **T1-PREVIEW** | Optional; wipe clip-path prototype |
| **T1-DOC** | `FEATURES.md`, `transitions.md` implementation status |

Can merge UI with Pack 0 if Pack 0 merged first on integration branch.

### Risks

| Risk | Mitigation |
|------|------------|
| Pack 1 before Pack 0 | UI shows wipe, export still `fade` — block merge until T-02 lands |
| Dip audio policy wrong | Use policy table in code comments + test |
| Preview mismatch | Badge + disclaimer |
| 4 wipes clutter UI | Direction sub-select or compact icons |
| Iris variants | Ship `circleopen` only; document `circleclose` as fast follow |

---

## File path index

| Area | Paths |
|------|-------|
| Catalog (new) | `clipcraft/src/lib/transitionCatalog.ts` |
| Timeline | `lib/transitions.ts`, `types.ts`, `oseproj.ts` |
| Inspector | `InspectorTransitionsTab.tsx`, `InspectorPanel.tsx` |
| Timeline chrome | `TimelineChrome.tsx`, `App.css` |
| Export | `lib/tauri.ts`, `clip-schema.ts`, `ffmpeg.rs` |
| Research | `docs/research/transitions.md`, `TRANSITIONS_DIFFICULTY_ASSESSMENT.md` |