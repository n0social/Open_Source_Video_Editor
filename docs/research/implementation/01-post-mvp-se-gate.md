# 01 — Post-MVP-SE gate & coordinator docs

**Tracks:** `BUILD_QUEUE` **Post-MVP-SE** · Wave 0 **1c** (optional MVP tag) · doc hygiene  
**Baseline:** `cursor/clipcraft-mvp-8a33` (+ `cursor/wave3-integration-8a33` merge for test/CI)  
**Audience:** Coordinator / release train — verification only, no implementation in this doc.

---

## What Post-MVP-SE means on the queue

Row **Post-MVP-SE** in [`docs/BUILD_QUEUE.md`](../../BUILD_QUEUE.md) (Wave 8) is the checkbox gate for **deep save / export UX**, not a single PR. It links:

| Reference | Path | Use when gating |
|-----------|------|-----------------|
| Roadmap §3 acceptance | [`docs/FEATURE_ROADMAP_POST_MVP.md`](../../FEATURE_ROADMAP_POST_MVP.md) | User-visible goals (Save vs Export copy, guards, recent, relink, autosave) |
| System design | [`docs/SAVE_EXPORT_SYSTEM.md`](../../SAVE_EXPORT_SYSTEM.md) | Terminology, autosave sidecars, export flow |
| Follow-up backlog | [`docs/debug/SAVE_EXPORT_FOLLOWUP.md`](../../debug/SAVE_EXPORT_FOLLOWUP.md) | Items still open after wave merges |
| Wave 3 merge note | Same `BUILD_QUEUE` row | Confirms **#71–#73** family landed on MVP train (`e426eca`+): save-before-export, stale export range, relink batch, offline media, recovery/export, autosave interval, preview/effects/settings polish |

**Coordinator rule:** Check **Post-MVP-SE** only when roadmap §3 criteria are met on the integration tip *and* linked BUILDSET rows (B-1.2-03…07, B-1.20-06 where applicable) are reflected in [`docs/FEATURES.md`](../../FEATURES.md) / [`docs/BUILDSET.md`](../../BUILDSET.md) Status columns.

---

## Pre-gate inventory (code paths to spot-check)

Verify on integration branch without re-deriving scope:

| Area | Paths to open | What “done” looks like |
|------|---------------|-------------------------|
| Save / dirty | `clipcraft/src/components/layout/TopBar.tsx`, `clipcraft/src/App.tsx` | Save vs Export labeling; dirty dot; unsaved guard on welcome / open / close |
| Recent | `clipcraft/src/components/WelcomeScreen.tsx`, app-data recent store (see `oseproj` / settings helpers) | Last N projects on welcome + menu |
| Relink | `clipcraft/src/lib/mediaRelink.ts`, `clipcraft/src/components/RelinkMediaDialog.tsx`, `App.tsx` wiring | Missing assets on open; batch relink |
| Autosave / recovery | `clipcraft/src/lib/autosaveRecovery.ts`, `AboutDialog.tsx` / `SettingsDialog.tsx` interval | Interval setting; recovery file on crash path |
| Export UX | `App.tsx` export modal, `StatusBar.tsx`, save-before-export + stale range logic | Empty-state reasons; last path; range respect |
| Docs | `SAVE_EXPORT_SYSTEM.md`, `FEATURE_ROADMAP_POST_MVP.md` §3 | “Current MVP state” tables match tip SHA |

---

## Wave 0 **1c** — optional V1.0 / MVP integration tag

Separate from Post-MVP-SE: **1c** in [`BUILD_QUEUE.md`](../../BUILD_QUEUE.md) is **Coordinator-Train-A** optional tag / ship note after V1.20 polish.

| Asset | Path |
|-------|------|
| Tag helper script | [`clipcraft/scripts/tag-mvp-release.sh`](../../../clipcraft/scripts/tag-mvp-release.sh) |
| Ship narrative | [`docs/SHIP_V1.20.md`](../../SHIP_V1.20.md) |
| Smoke checklist | [`docs/debug/V120_SMOKE_CHECKLIST.md`](../../debug/V120_SMOKE_CHECKLIST.md) |
| Release workflow | [`.github/workflows/clipcraft-release.yml`](../../../.github/workflows/clipcraft-release.yml) |

### Tag script coordinator checklist

1. **Clean tree** — script exits if `git diff-index` reports dirty working tree.
2. **Branch** — default `cursor/clipcraft-mvp-8a33`; override via 2nd arg if coordinator tags another integration ref.
3. **Fetch / pull** — script runs `git fetch` + `checkout` + `pull` on target branch.
4. **Tag name** — default `v0.20.0-mvp` (1st arg override); aborts if tag already exists locally.
5. **Annotated message** — script sets message “RenderEdit Studio MVP 0.20.0 — V1.0–V1.19 + ship polish”.
6. **Push** — script prints `git push origin <TAG>`; coordinator pushes only after smoke approval ([`SHIP_V1.20.md`](../../SHIP_V1.20.md): do not publish installers until checklist passes).
7. **CI** — watch **RenderEdit Studio Release** on tag push; **B-0-02** installer upload may still be coordinator-owned per queue row V1.20.

Manual equivalent (documented in `SHIP_V1.20.md`) matches script behavior if script cannot run in CI pod.

---

## `FEATURES.md` checkbox sync process

Pattern established by **B-1.0-20** (Wave 1 **1a**): every shipped version gate updates **both** product checkboxes and build tracking.

| Step | Owner | Action |
|------|-------|--------|
| 1 | Implementing agent | Land feature on `cursor/clipcraft-mvp-8a33` (or merge PR to it). |
| 2 | Same PR or follow-up DOC | In [`docs/FEATURES.md`](../../FEATURES.md), tick version-scoped bullets that match behavior; add post-MVP bullets (e.g. save/export UX, effects catalog) when user-visible. |
| 3 | Coordinator | In [`docs/BUILDSET.md`](../../BUILDSET.md), set matching **Build ID** `Status` → `done` / `partial`. |
| 4 | Coordinator | In [`docs/BUILD_QUEUE.md`](../../BUILD_QUEUE.md), check wave row (e.g. **Post-MVP-SE**) only when the *whole* row’s intent is satisfied, not a single sub-PR. |
| 5 | Coordinator | In [`docs/BUILD_AGENT_ASSIGNMENTS.md`](../../BUILD_AGENT_ASSIGNMENTS.md), refresh assignment table if agent ownership changed. |
| 6 | Optional release | Update [`docs/SHIP_V1.20.md`](../../SHIP_V1.20.md) or successor ship note + CHANGELOG excerpt when cutting a tag. |

**Anti-patterns:** Checking **Post-MVP-SE** because wave3 partial UX merged; ticking `FEATURES.md` without BUILDSET ID; tagging **1c** before **1c-gate** timeline-edit gate and **1a**/**1b** remain `[x]` on integration.

---

## Post-MVP-SE completion checklist (coordinator)

Use as merge gate for the last SE PR in the train:

- [ ] Roadmap §3 acceptance criteria each have a corresponding merged branch or explicit waiver in `BUILD_QUEUE`.
- [ ] `FEATURES.md` post-MVP / persistence section matches tip (no stale “deferred only” copy for shipped items).
- [ ] `SAVE_EXPORT_SYSTEM.md` and `SAVE_EXPORT_FOLLOWUP.md` reconciled (open items either ticked or moved to Wave 9+).
- [ ] `BUILD_QUEUE` **Post-MVP-SE** → `[x]`.
- [ ] Debug smoke: welcome → edit → save → export → relink path documented in `docs/debug/` if new edge cases found.
- [ ] **1c** tag decision recorded (tag pushed, waived, or deferred) independent of Post-MVP-SE.

---

## Related paths (no code)

| Topic | Path |
|-------|------|
| Ordered coordinator queue | `docs/BUILD_QUEUE.md` |
| SE phased PR names (SE-01…06) | `docs/FEATURE_ROADMAP_POST_MVP.md` §3 |
| Version ↔ build ID map | `docs/BUILDSET.md` |
| Agent ownership | `docs/BUILD_AGENT_ASSIGNMENTS.md` |
| Product checkbox source | `docs/FEATURES.md` |
| Multi-version schedule | `docs/BUILD_MULTI_VERSION_SCHEDULE.md` |

---

## Risks

| Risk | Mitigation |
|------|------------|
| Wave3 note on queue row implies SE done | Treat note as “landed enablers”; still run §3 checklist |
| Tag on wrong SHA | Script pulls mvp; coordinator confirms tip matches intended release |
| FEATURES / BUILDSET drift | Same PR as feature or DOC-only PR immediately after merge |