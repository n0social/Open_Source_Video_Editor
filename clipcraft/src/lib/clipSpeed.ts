/** Timeline speed / duration (V1.18, B-1.18-01). */

export const SPEED_PERCENT_MIN = 50;
export const SPEED_PERCENT_MAX = 200;
export const DEFAULT_SPEED_PERCENT = 100;

export function normalizeSpeedPercent(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return DEFAULT_SPEED_PERCENT;
  return Math.min(SPEED_PERCENT_MAX, Math.max(SPEED_PERCENT_MIN, value));
}

export function sourceSpanSecs(clip: { trimIn: number; trimOut: number }): number {
  return Math.max(0, clip.trimOut - clip.trimIn);
}

/** Timeline duration after speed retime (source span ÷ speed factor). */
export function timelineDurationForClip(clip: {
  trimIn: number;
  trimOut: number;
  speedPercent?: number;
}): number {
  const source = sourceSpanSecs(clip);
  const speed = normalizeSpeedPercent(clip.speedPercent);
  return source * (DEFAULT_SPEED_PERCENT / speed);
}

/** Speed % so marked source duration fills a fixed timeline duration (B-1.18-02). */
export function speedPercentForFitToFill(
  sourceDurationSecs: number,
  timelineDurationSecs: number,
): number | null {
  if (sourceDurationSecs <= 1e-6 || timelineDurationSecs <= 1e-6) return null;
  return normalizeSpeedPercent((sourceDurationSecs / timelineDurationSecs) * DEFAULT_SPEED_PERCENT);
}