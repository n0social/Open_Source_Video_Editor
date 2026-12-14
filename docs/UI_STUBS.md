# UI stubs — inspector & media bin

Chrome-only placeholders before functionality trains land. **No stub control changes export, project data, or preview** except where noted (Edit tab color sliders are live).

## Edit gate

Timeline trim, color sliders, and future stacks follow [`editGate.ts`](../clipcraft/src/lib/editGate.ts):

- `canEditClip === true` when program monitor has focus **and** a timeline clip is selected.
- Source-bin preview may show the **Edit** tab trim stub message; transform / video stubs stay hidden until the gate passes.

## Media bin — Templates tab

| Element | Behavior |
|---------|----------|
| Tab | Switchable; content is informational |
| Sample cards | Decorative only; labeled **Preview only**; no import or drag |
| Roadmap | Starter templates target **V1.2+** after `.oseproj` and multi-track |

## Inspector — Edit tab stubs

| Section | Schema / defaults | Ships |
|---------|-------------------|--------|
| Transform | `withClipVideoDefaults(clip).transform` neutrals from [`clip-schema.ts`](../clipcraft/src/clip-schema.ts) | B-1.13-06 |
| Color sliders | Live `clip.color` | B-1.13-07 (shipped) |
| Look (LUT) | Disabled select, always None | Post-V1.20 |
| Video (opacity / blend) | Read-only 100% / Normal | B-1.13-08 |

Controls are disabled or read-only; hints cite the planned BUILD id.

## Inspector — Effects & Transitions tabs

| State | Empty copy |
|-------|------------|
| No clip | Prompt to select a timeline clip |
| Clip, gate closed | Explain program focus + timeline selection |
| Clip + gate open | V1.14+ stack placeholder; no editable stack |

Tabs are clickable; bodies reuse the same gate rules as trim.

## Tokens

Stub surfaces use ClipCraft tokens from [`tokens.css`](../clipcraft/src/tokens.css) via `App.css` (`--cc-*`).

## Related docs

- [`INTERFACES.md`](../clipcraft/src/INTERFACES.md) — component props
- [`CLIP_SCHEMA.md`](../clipcraft/src/CLIP_SCHEMA.md) — neutral defaults wire format