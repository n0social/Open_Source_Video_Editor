import { clampClipTrim } from "./trim";
import type { TimelineClip } from "../types";
import { clampAudioTrimPatch, effectiveAudioTrim } from "./splitAvTrim";

const MIN_SEGMENT = 0.1;

/** Clamp slip delta so video (and optional split audio) stay within source media. */
export function clampSlipDelta(
  clip: TimelineClip,
  delta: number,
  sourceDurationSecs: number | undefined,
): number {
  const maxOut = Math.max(sourceDurationSecs ?? clip.trimOut, MIN_SEGMENT);
  let d = delta;
  d = Math.max(d, -clip.trimIn);
  d = Math.min(d, maxOut - clip.trimOut);

  if (clip.audioTrimIn != null || clip.audioTrimOut != null) {
    const audio = effectiveAudioTrim(clip);
    d = Math.max(d, -audio.trimIn);
    d = Math.min(d, maxOut - audio.trimOut);
  }
  return d;
}

/** Shift source in/out together; timeline duration unchanged (B-1.11-01). */
export function slipClip(
  clip: TimelineClip,
  delta: number,
  sourceDurationSecs: number | undefined,
): TimelineClip {
  const d = clampSlipDelta(clip, delta, sourceDurationSecs);
  if (Math.abs(d) < 1e-6) return clip;

  let next = clampClipTrim(
    clip,
    { trimIn: clip.trimIn + d, trimOut: clip.trimOut + d },
    sourceDurationSecs,
  );

  if (clip.audioTrimIn != null || clip.audioTrimOut != null) {
    const audio = effectiveAudioTrim(clip);
    const audioPatch = clampAudioTrimPatch(
      clip,
      { audioTrimIn: audio.trimIn + d, audioTrimOut: audio.trimOut + d },
      sourceDurationSecs,
    );
    next = { ...next, ...audioPatch };
  }

  return next;
}