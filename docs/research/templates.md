# Templates — research & delivery plan

**Status:** Research note  
**Last updated:** 2026-12-13  
**Branch context:** `cursor/research-templates-8a33` · base `cursor/clipcraft-mvp-8a33`  
**Related specs:** [BUILDSET.md](../BUILDSET.md) (B-1.0-04), [FEATURES.md](../FEATURES.md), [mockup-source.html](../images/mockup-source.html)

---

## 1. Summary

RenderEdit Studio’s approved UI places **Templates** beside **Project Media** in the left bin. V1.0 ships that tab as a **disabled stub** (“Coming soon”) so layout matches the mockup without committing to template content before project save, multi-track, titles, and transitions exist.

This document compares how **DaVinci Resolve**, **Adobe Premiere Pro**, and **CapCut** handle templates; separates **full project templates** from **motion/title building blocks**; proposes **file formats** for an offline open-source editor; covers **legal and asset** constraints; and maps a **phased delivery** aligned with the FEATURES roadmap.

**Recommendation in one line:** Treat “templates” as two products—**(A) starter timelines** (`.oseproj` + optional bundled placeholder media) and **(B) reusable title/transition presets** (small JSON/SVG packs)—ship (A) after V1.2 project I/O, and (B) after V1.15 titles / V1.14 transitions, with everything installable offline and no proprietary `.mogrt` / `.drfx` import in early phases.

---

## 2. Templates tab in the UI mockup

### 2.1 Where it lives

| Surface | Behavior |
|---------|----------|
| [mockup-source.html](../images/mockup-source.html) | Tab strip: **Project Media** \| **Templates**; mockup shows media grid only (Templates not expanded). |
| `MediaBinPanel.tsx` | **Project Media** active; **Templates** `disabled` + `title="Coming soon"`. |
| [BUILDSET.md](../BUILDSET.md) B-1.0-04 | Templates tab disabled / “Coming soon” — **Post–V1.0 (content TBD)**. |

The mockup’s media grid already hints at template-adjacent assets (`Text_Animation_1.mov`, `Logo_Animation.mov`) on the **Project Media** tab—placeholder thumbnails, not a separate template library.

### 2.2 Intended UX (target, not V1.0)

When enabled, **Templates** should reuse the same chrome as Project Media (search, 2-column thumb grid) but browse **read-only starter content** shipped with the app or installed under user data—not the user’s imported bin.

```text
┌─ Project Media │ Templates ─┐
│  Search…                    │
│  ┌────┐ ┌────┐              │
│  │thumb│ │thumb│  categories │
│  └────┘ └────┘  (optional)  │
└─────────────────────────────┘
```

**Interactions to design for:**

| Action | Expected result |
|--------|-----------------|
| Click template card | Preview (looping GIF/WebM thumb or first-frame + duration badge). |
| **Use template** / double-click | New project or “replace sequence” flow: load timeline + bin placeholders; user relinks or replaces slots. |
| Drag to timeline | Only after timeline supports gaps, placeholders, and multi-track (late V1.x). |
| Search / filter | By category (Vlog, Promo, Podcast clip), aspect (16:9, 9:16), duration. |

**Do not** mirror CapCut’s TikTok/community gallery in V1—RenderEdit Studio is offline-first and has no account or CDN for third-party template discovery.

---

## 3. What competitors offer

### 3.1 DaVinci Resolve

Resolve mixes several template concepts:

| Kind | What the user gets | Typical files / install |
|------|-------------------|-------------------------|
| **Project template** | Entire project: bins, timelines, grades, Fusion comps, often **linked** stock media | `.drp` / archive; open project → relink media → copy timeline or title into working project |
| **Fusion title / transition / generator** | Reusable effect from Effects Library on Edit page | `.drfx` (bundle, double-click install) or `.setting` macros in Fusion templates folders |
| **Power Bins / shared bins** | Persistent bin across projects (team “starter kit”) | Inside Resolve database / project copy |

Third-party marketplaces often ship lazy **project-only** titles (open `.drp`, copy-paste one title)—power users prefer **`.drfx` / macro `.setting`** for library integration.

**Takeaways for RenderEdit Studio:** Full-project templates are heavy and relink-prone; **library-installed presets** scale better for lower thirds and intros once we have a title engine.

### 3.2 Adobe Premiere Pro

| Kind | What the user gets | Typical files / install |
|------|-------------------|-------------------------|
| **Motion Graphics Template (MOGRT)** | Parametric title/lower-third/transition; editable in Premiere without opening AE | `.mogrt` → Local Templates folder / Graphics Templates panel |
| **After Effects project** | Full customization in AE; optional `.mogrt` export for editors | `.aep` |
| **Sequence / project presets** | Starting edit structure, bins, sequences | `.prproj` or team Production workflows |

MOGRTs are **not** in the Project panel—they are a **parallel library**. Adobe Stock adds online browse; local install is drag-and-drop or Install MGT.

**Takeaways:** Separate **“graphics templates”** from **project media**; expose a small set of **parameters** (text, colors) in the inspector; version compatibility matters (AE version embedded in MOGRT).

### 3.3 CapCut

CapCut’s template story is **mobile-first and cloud-gated**:

| Platform | Template experience (2025–2026 docs) |
|----------|--------------------------------------|
| **Mobile** | Full library, TikTok integration, replace placeholders, trending templates |
| **Desktop** | Small set of **official preloaded** templates on new project; **no** community/TikTok browse; many mobile templates **break or static-preview** on PC |
| **Web** | Limited official set; not full mobile gallery |

Desktop “offline” only shows **built-in** templates already on disk—no discovery without network.

**Takeaways for RenderEdit Studio:** CapCut proves **placeholder-based** “swap your clips” is popular, but **desktop + offline + no account** forces a **small, curated, fully local** pack—not a social template store.

### 3.4 Open-source editors (reference)

| Editor | Pattern |
|--------|---------|
| **OpenShot** | SVG **title templates** in Title Editor; user drops `*.svg` into `title_templates/`; **project** is JSON `.osp` (usable as API template via load). |
| **Kdenlive** | `.kdenlivetitle` in user `titles/` folder; **template titles** with `%s` placeholder; optional KDE Store download (online). |

These are closer to RenderEdit Studio’s constraints: **file-based**, **offline**, **no proprietary MOGRT**.

---

## 4. Taxonomy: project templates vs motion/title templates

Use consistent language in issues and UI copy:

| Term | Scope | Mutates | User mental model |
|------|--------|---------|-------------------|
| **Starter timeline (project template)** | Whole sequence: tracks, clip layout, markers, transition slots, **media placeholders** | Creates or replaces **project/sequence** | “CapCut-style template” / “Resolve project template” |
| **Title / motion template** | One graph: text styles, simple animation keyframes, duration | **One clip** (or generator) on timeline | “MOGRT-like” / “lower third” |
| **Transition preset** | Paired handles + default duration | **Between two clips** | Dissolve/wipe preset (V1.14+) |
| **Effect preset** | Filter stack on one clip | Clip **effects** stack | LUT + blur preset (post–V1.14) |
| **Bin preset** | Folder of commonly used assets | **Media bin** only | Resolve Power Bin lite |

**V1.0–V1.2:** None of the above are functional; tab is stub only.  
**First functional template type:** **Starter timeline** (needs `.oseproj` + placeholders).  
**Second:** **Title templates** (needs V1.15 text clips + V2 for animation).

Avoid calling the HTML mockup a “UI template”—FEATURES.md uses “full template” to mean **layout reference**, not user-facing Templates feature.

---

## 5. File formats

### 5.1 RenderEdit Studio project baseline (prerequisite)

BUILDSET **S5** / V1.2 targets **`.oseproj`** (JSON): bin references, sequence, trims, **paths to media**, not embedded video blobs.

```json
{
  "schema": "clipcraft.oseproj",
  "version": 1,
  "sequence": { "fps": 30, "width": 1920, "height": 1080 },
  "assets": [{ "id": "…", "path": "/absolute/or/relative.mp4", "role": "placeholder" }],
  "clips": [{ "id": "…", "assetId": "…", "start": 0, "trimIn": 0, "trimOut": 5.0 }]
}
```

(Exact schema is owned by B-1.2-01; templates must **embed or reference** the same schema version.)

### 5.2 Proposed: starter timeline package (`.clipcraft-template`)

A **directory** or **zip** with manifest—keeps Git and release artifacts clear:

```text
My_Vlog_Starter.clipcraft-template/
  manifest.json          # id, name, category, schemaVersion, aspect, durationHint
  project.oseproj        # sequence + placeholder asset entries
  media/
    placeholder_01.mp4   # short CC0 loop or blurred abstract (optional)
    placeholder_audio.wav
  thumb.webp             # grid preview
  LICENSES.txt           # fonts, media, attribution
```

**`manifest.json` (sketch):**

```json
{
  "id": "io.clipcraft.template.vlog-starter",
  "name": "Vlog Starter",
  "category": "vlog",
  "projectFile": "project.oseproj",
  "placeholders": [
    { "assetId": "slot_a", "label": "Main clip", "minDuration": 3 }
  ],
  "requires": { "minApp": "1.2.0", "features": ["v1_track", "a1_track"] }
}
```

**Install locations (offline):**

| Source | Path |
|--------|------|
| Shipped with app | `$RESOURCE/templates/` (read-only) |
| User-installed | OS app data: `RenderEdit Studio/templates/` |
| Developer / power user | Import folder or `.clipcraft-template` zip |

### 5.3 Proposed: title / motion preset (`.clipcraft-title`)

After V1.15, a **single JSON** (or JSON + SVG) describing text layout and style—analogous to OpenShot SVG / Kdenlive `.kdenlivetitle`, not MOGRT:

```json
{
  "schema": "clipcraft.title",
  "version": 1,
  "name": "Lower Third — Steel",
  "durationDefault": 4.0,
  "parameters": [
    { "id": "line1", "type": "string", "default": "Name" },
    { "id": "line2", "type": "string", "default": "Role" },
    { "id": "accent", "type": "color", "default": "#526D82" }
  ],
  "layout": { "…": "engine-specific; TBD with title renderer" }
}
```

Drag onto V2 → instantiate **text clip** with inspector bindings to `parameters`.

### 5.4 Formats we should **not** prioritize early

| Format | Reason |
|--------|--------|
| `.mogrt` | Proprietary; AE runtime; licensing and parser cost |
| `.drfx` / Fusion `.setting` | Fusion graph; incompatible with FFmpeg-first pipeline |
| `.prproj` / `.drp` | Opaque or tool-specific; poor fit for OSS maintenance |
| CapCut native template packages | Undocumented, mobile-bound, cloud-dependent |

Optional **far-future**: import **plain SVG** titles (OpenShot-compatible subset) as a bridge for community art.

---

## 6. Shipping starter timelines in an offline OSS editor

### 6.1 Content strategy

| Approach | Pros | Cons |
|----------|------|------|
| **Timeline-only** (no bundled media) | Tiny download; no stock licensing | Empty gray placeholders—weak first-run wow |
| **Timeline + bundled placeholders** | CapCut-like swap flow; works offline | Larger installer; must license media |
| **Timeline + generator clips** (color bars, silent audio) | Tiny; no stock | Less polished |

**Recommended:** Ship **3–6** starters in **1.2.x / 1.3** window—e.g. “Blank 16:9”, “3-slot vertical podcast”, “Promo with title gaps”—most using **synthetic placeholders** (generated color fields / silent WAV) plus **one** CC0 demo clip pack optional download.

### 6.2 Apply flow

1. User opens **Templates** tab → selects card.  
2. **Use template** → confirm “New project” (or save current first).  
3. Load `project.oseproj`; resolve asset paths relative to template root.  
4. Show **placeholder relink UI** (same as missing media on open): per-slot “Replace…”  
5. Optional: **aspect mismatch** warning if sequence ≠ app default.

### 6.3 Engine dependencies

| FEATURES milestone | Enables |
|--------------------|---------|
| V1.2 `.oseproj` save/open | Serialize/deserialize template timelines |
| V1.7 A1 | Music bed + VO slots in starters |
| V1.14 transitions | Template includes dissolve regions |
| V1.15 titles | Text placeholders as real title clips |
| V1.16 V2 | Overlays, PiP-style starters |
| V1.13 sequence settings | 9:16 vs 16:9 template packs |

Templates tab **UI** can ship earlier (browse + preview) if “Use” is gated on schema support.

### 6.4 Build / repo layout

```text
clipcraft/
  resources/
    templates/
      manifest.index.json    # list for app boot
      vlog-starter/
      promo-minimal/
```

Index built at compile time or checked in; CI validates every template opens and round-trips through project loader.

---

## 7. Legal, licensing, and assets

### 7.1 Principles (match product spec)

- **No watermarks** on export; templates must not inject forced branding (optional end-card template is fine if user-editable).  
- **Offline core**—template **install** may be manual drag-drop; no required phone-home to *use* shipped templates.  
- **Open source** repo: only commit assets we can **redistribute** (CC0, CC-BY with attribution file, SIL OFL fonts, self-made loops).

### 7.2 Asset checklist per template pack

| Asset type | Requirement |
|------------|-------------|
| **Video/audio placeholders** | CC0 or recorded in-house; **no** Mixkit/Pixabay “free for video” in git without matching license file |
| **Fonts** | OFL or bundled with license; list in `LICENSES.txt` |
| **Music** | Avoid stock with “no redistribution” in template pack; prefer silent bed + user import |
| **Trademarks** | No “YouTube/TikTok/Instagram” logo templates without permission |
| **Contributor templates** | CLA or explicit “CC-BY-SA / MIT” on manifest; moderation if gallery added later |

### 7.3 Attribution UX

- Ship **`LICENSES.txt`** inside each `.clipcraft-template`.  
- Optional **Help → About → Third-party assets** aggregates manifests.  
- For CC-BY placeholders, **no burned-in attribution on export** unless user adds title clip (stock licenses vary—prefer **CC0** for bundled media).

### 7.4 Third-party template ecosystems

Selling or importing Envato/Motion Array/Adobe Stock MOGRTs is **out of scope** for the OSS core; users may use those tools externally and import plain media into RenderEdit Studio.

---

## 8. Phased delivery

Aligned with [BUILDSET.md](../BUILDSET.md) and [FEATURES.md](../FEATURES.md):

| Phase | Version | Templates scope | Build / product notes |
|-------|---------|-----------------|------------------------|
| **0** | **V1.0** | Tab stub only | B-1.0-04 — disabled; copy “Coming soon” |
| **1** | **V1.2** | Schema + loader for starter timelines; 1–2 synthetic starters | Depends on B-1.2-01 `.oseproj`; enable tab; “Use template” → new project |
| **2** | **V1.7–V1.13** | Starters with A1 beds, 9:16 pack, markers for export range | Sequence settings + audio |
| **3** | **V1.14–V1.15** | Transition + **title presets** in Templates or Inspector sub-library | Crossfade in template JSON; text parameters |
| **4** | **V1.16+** | Multi-track starters (PiP, B-roll grid) | V2 placeholders |
| **5** | **Post–V1.20** | User-saved **custom templates** (Save project as template); import zip | Optional community repo on GitHub, not in-app store |
| **Non-goal** | — | CapCut-style social feed, Adobe Stock browse, MOGRT import | Conflicts with offline OSS positioning |

### 8.1 Suggested build IDs (future)

| ID | Task | Deps |
|----|------|------|
| B-TPL-01 | `resources/templates` + index manifest + CI validate | B-1.2-01 |
| B-TPL-02 | Templates tab: list/grid from index (offline) | B-1.0-04, B-TPL-01 |
| B-TPL-03 | “Use template” → new project from `.oseproj` | B-1.2-02 |
| B-TPL-04 | Placeholder replace / relink UX for template slots | B-1.2-03 |
| B-TPL-05 | Title preset format + drag to timeline | B-1.15-xx |
| B-TPL-06 | Document template authoring for contributors | DOC |

---

## 9. Open questions

1. **New project vs merge** — Should “Use template” always create a new project, or allow merging a starter into the current sequence?  
2. **Vertical video** — Prioritize 9:16 starters when V1.13 lands, or stay 16:9-only for first pack?  
3. **Animation** — V1.15 is static text; defer “motion templates” to V2+ keyframes or accept FFmpeg `drawtext` + simple fades only?  
4. **Naming** — Public folder name: `Templates` vs `Starters` (less confusion with UI layout “template”)?  
5. **Schema alias** — Standardize on `.oseproj` only inside packages, or allow `project.clipcraft.json` alias per product spec note?

---

## 10. References

- RenderEdit Studio UI: [mockup-source.html](../images/mockup-source.html), [FEATURES.md](../FEATURES.md) § UI mockup chrome  
- Adobe: [Motion Graphics templates (.mogrt)](https://helpx.adobe.com/premiere-pro/using/motion-graphics-templates.html)  
- Blackmagic: [Fusion Reference Manual — Templates / title macros](https://documents.blackmagicdesign.com/UserManuals/Fusion18_Manual.pdf)  
- CapCut: [Use and export templates](https://www.capcut.com/help/use-and-export-templates-in-capcut) (platform limitations)  
- OpenShot: [Title templates (SVG)](https://www.openshot.org/files/user-guide/titles.html)  
- Kdenlive: [Template titles](https://docs.kdenlive.org/en/titles_and_graphics/titles/title_template_titles.html)