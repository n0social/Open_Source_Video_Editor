/** Parse ffprobe `avg_frame_rate` strings like `30000/1001` or `30`. */
export function parseFrameRateString(raw: string | undefined): number | undefined {
  if (!raw?.trim()) return undefined;
  const trimmed = raw.trim();
  const slash = trimmed.indexOf("/");
  if (slash >= 0) {
    const num = Number(trimmed.slice(0, slash));
    const den = Number(trimmed.slice(slash + 1));
    if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return undefined;
    return num / den;
  }
  const single = Number(trimmed);
  return Number.isFinite(single) && single > 0 ? single : undefined;
}