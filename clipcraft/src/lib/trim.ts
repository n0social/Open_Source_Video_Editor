import { withClipVideoDefaults } from "../clip-schema";
import type { TimelineClip } from "../types";

const MIN_TRIM_GAP = 0.05;
const MIN_SEGMENT = 0.1;

/** Clamp trim in/out to source duration and keep a minimum segment length. */
export function clampClipTrim(
  clip: TimelineClip,
  patch: Partial<TimelineClip>,
  sourceDurationSecs: number | undefined,
): TimelineClip {
  const merged = {
    ...clip,
    ...patch,
    color: patch.color
      ? { ...withClipVideoDefaults(clip).color, ...patch.color }
      : clip.color,
    transform: patch.transform
      ? { ...withClipVideoDefaults(clip).transform, ...patch.transform }
      : clip.transform,
  };
  const maxOut = Math.max(sourceDurationSecs ?? merged.trimOut, MIN_SEGMENT);

  let trimIn = Math.max(0, merged.trimIn);
  let trimOut = Math.min(maxOut, merged.trimOut);

  if (trimOut <= trimIn + MIN_TRIM_GAP) {
    trimOut = Math.min(maxOut, trimIn + MIN_SEGMENT);
  }
  if (trimIn >= trimOut - MIN_TRIM_GAP) {
    trimIn = Math.max(0, trimOut - MIN_SEGMENT);
  }

  return { ...merged, trimIn, trimOut };
}