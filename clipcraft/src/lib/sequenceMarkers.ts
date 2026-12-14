import type { SequenceExportRange, SequenceMarker } from "../types";

export function markersSorted(markers: SequenceMarker[]): SequenceMarker[] {
  return [...markers].sort((a, b) => a.time - b.time || a.name.localeCompare(b.name));
}

export function nextMarkerTime(markers: SequenceMarker[], after: number): SequenceMarker | null {
  const sorted = markersSorted(markers);
  for (const m of sorted) {
    if (m.time > after + 1e-6) return m;
  }
  return null;
}

export function prevMarkerTime(markers: SequenceMarker[], before: number): SequenceMarker | null {
  const sorted = markersSorted(markers);
  for (let i = sorted.length - 1; i >= 0; i--) {
    const m = sorted[i]!;
    if (m.time < before - 1e-6) return m;
  }
  return null;
}

/** Resolved export span in timeline seconds; null when no range is active. */
export function effectiveExportRange(
  range: SequenceExportRange,
  sequenceDuration: number,
): { start: number; end: number } | null {
  const start = range.exportIn ?? 0;
  const end = range.exportOut ?? sequenceDuration;
  if (range.exportIn == null && range.exportOut == null) return null;
  if (end <= start + 1e-4) return null;
  const clampedStart = Math.max(0, Math.min(start, sequenceDuration));
  const clampedEnd = Math.max(clampedStart + 0.05, Math.min(end, sequenceDuration));
  return { start: clampedStart, end: clampedEnd };
}

export function defaultMarkerName(markers: SequenceMarker[]): string {
  return `Marker ${markers.length + 1}`;
}