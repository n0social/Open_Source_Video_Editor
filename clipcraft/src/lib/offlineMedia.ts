import { isA1Clip } from "./a1Track";
import { pathExists } from "./appStorage";
import { isTimelineClip } from "./timelineTrack";
import type { A1TrackItem, TimelineTrackItem } from "../types";

export function collectTimelineSourcePaths(
  v1: TimelineTrackItem[],
  v2: TimelineTrackItem[],
  a1: A1TrackItem[],
): string[] {
  const paths = new Set<string>();
  for (const track of [v1, v2]) {
    for (const item of track) {
      if (isTimelineClip(item) && item.sourcePath) paths.add(item.sourcePath);
    }
  }
  for (const item of a1) {
    if (isA1Clip(item) && item.sourcePath) paths.add(item.sourcePath);
  }
  return [...paths];
}

export async function findMissingPaths(paths: string[]): Promise<string[]> {
  const missing: string[] = [];
  for (const path of paths) {
    if (!(await pathExists(path))) missing.push(path);
  }
  return missing;
}

export async function findOfflinePathsOnTimeline(
  v1: TimelineTrackItem[],
  v2: TimelineTrackItem[],
  a1: A1TrackItem[],
): Promise<string[]> {
  return findMissingPaths(collectTimelineSourcePaths(v1, v2, a1));
}

function basename(path: string): string {
  const parts = path.split(/[/\\]/);
  return parts[parts.length - 1] ?? path;
}

export function formatOfflineExportBlockMessage(missingPaths: string[]): string {
  if (missingPaths.length === 0) return "";
  const names = missingPaths.map(basename);
  const preview = names.slice(0, 3).join(", ");
  const extra = names.length > 3 ? ` and ${names.length - 3} more` : "";
  return `Export blocked: the timeline references offline media (${preview}${extra}). Relink files in the bin or remove those clips.`;
}