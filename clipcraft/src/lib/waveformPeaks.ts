/** Interleaved min/max pairs from Rust `ffmpeg_audio_peaks` (peaks_v2_minmax). */

export type MinMaxColumn = { min: number; max: number };

/** Map trimmed peak buckets to one min/max pair per screen column. */
export function resamplePeaksToColumns(
  peaks: Float32Array,
  startBucket: number,
  endBucket: number,
  columnCount: number,
): MinMaxColumn[] {
  const bucketCount = Math.floor(peaks.length / 2);
  if (bucketCount < 1 || columnCount < 1) return [];

  const start = Math.max(0, Math.min(startBucket, bucketCount - 1));
  const end = Math.max(start + 1, Math.min(endBucket, bucketCount));
  const span = end - start;
  const cols: MinMaxColumn[] = [];

  for (let col = 0; col < columnCount; col++) {
    const b0 = start + Math.floor((col / columnCount) * span);
    const b1 = start + Math.floor(((col + 1) / columnCount) * span);
    const bEnd = Math.max(b0 + 1, b1);
    let min = Infinity;
    let max = -Infinity;
    for (let b = b0; b < bEnd && b < end; b++) {
      const lo = peaks[b * 2] ?? 0;
      const hi = peaks[b * 2 + 1] ?? 0;
      if (lo < min) min = lo;
      if (hi > max) max = hi;
    }
    if (!Number.isFinite(min)) {
      min = 0;
      max = 0;
    }
    cols.push({ min, max });
  }
  return cols;
}