# Color grading — MVP product decision

**Date:** 2026-12-13  
**Status:** Approved direction for RenderEdit Studio V1.x MVP (no implementation in this change set).

## Context

Sky approved merging the research pull requests that added grading-adjacent documentation only:

- #17 color grading
- #18 transitions
- #19 blend modes
- #20 templates
- #21 effects

Primary reference: [color-grading.md](./color-grading.md).

## Decision

**Primary color correction lives on the Edit tab only** — Lumetri-style basic controls in the existing inspector (exposure, contrast, saturation, temperature), same workspace as trim and transform.

**No separate Color page or tab for MVP grading.** A dedicated color workspace (Resolve-style page, scopes, node graph) is explicitly out of scope until a later pro/V2 milestone.

## Rationale (short)

- Matches RenderEdit Studio’s “simple offline NLE” positioning and current shell (program monitor + timeline + inspector).
- Avoids splitting user attention across pages before multi-page navigation and pro tooling are product priorities.
- Research already documents deferred pro features; implementation should follow [BUILDSET.md](../BUILDSET.md) color build IDs when scheduled.