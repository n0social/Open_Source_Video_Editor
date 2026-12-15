import { markersSorted } from "./sequenceMarkers";
import type { SequenceMarker } from "../types";

function formatChapterTimestamp(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** YouTube chapter text (B-1.19-04) — one line per marker from timeline start. */
export function youtubeChaptersText(markers: SequenceMarker[]): string {
  const lines = markersSorted(markers).map(
    (m) => `${formatChapterTimestamp(m.time)} ${m.name.trim() || "Chapter"}`,
  );
  return lines.length ? `${lines.join("\n")}\n` : "";
}