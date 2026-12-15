import type { TimelineClip } from "../types";

export type EffectiveAudioTrim = { trimIn: number; trimOut: number };

/** Linked A1 uses explicit audio trim when set; otherwise follows video trim (B-1.10-03). */
export function effectiveAudioTrim(clip: TimelineClip): EffectiveAudioTrim {
  return {
    trimIn: clip.audioTrimIn ?? clip.trimIn,
    trimOut: clip.audioTrimOut ?? clip.trimOut,
  };
}

export function hasSplitAvTrim(clip: TimelineClip): boolean {
  const a = effectiveAudioTrim(clip);
  return Math.abs(a.trimIn - clip.trimIn) > 1e-4 || Math.abs(a.trimOut - clip.trimOut) > 1e-4;
}

export function clampAudioTrimPatch(
  clip: TimelineClip,
  patch: { audioTrimIn?: number; audioTrimOut?: number },
  sourceDurationSecs: number | undefined,
): Pick<TimelineClip, "audioTrimIn" | "audioTrimOut"> {
  const current = effectiveAudioTrim(clip);
  const maxOut = Math.max(sourceDurationSecs ?? current.trimOut, 0.1);
  let trimIn = patch.audioTrimIn ?? current.trimIn;
  let trimOut = patch.audioTrimOut ?? current.trimOut;
  trimIn = Math.max(0, Math.min(trimIn, maxOut));
  trimOut = Math.max(trimIn + 0.05, Math.min(trimOut, maxOut));
  return { audioTrimIn: trimIn, audioTrimOut: trimOut };
}