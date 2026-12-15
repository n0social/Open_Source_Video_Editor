import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import type { MediaAsset } from "../types";
import { probeMedia } from "./tauri";

export function mediaBasename(path: string): string {
  const parts = path.split(/[/\\]/);
  return parts[parts.length - 1] || path;
}

export async function pickRelinkMediaFolder(): Promise<string | null> {
  const selected = await open({
    multiple: false,
    directory: true,
  });
  if (selected === null) return null;
  if (Array.isArray(selected)) {
    const first = selected[0];
    return typeof first === "string" ? first : null;
  }
  return selected;
}

export async function listMediaFilesInFolder(folder: string): Promise<string[]> {
  return invoke<string[]>("list_media_files_in_folder", { folder });
}

/** Basename (case-insensitive) → absolute path; skips ambiguous duplicate names. */
export function indexMediaPathsByBasename(paths: string[]): Map<string, string> {
  const map = new Map<string, string>();
  const ambiguous = new Set<string>();
  for (const p of paths) {
    const key = mediaBasename(p).toLowerCase();
    if (ambiguous.has(key)) continue;
    if (map.has(key)) {
      ambiguous.add(key);
      map.delete(key);
      continue;
    }
    map.set(key, p);
  }
  return map;
}

function relinkLookupKey(asset: MediaAsset): string {
  const fromPath = asset.path ? mediaBasename(asset.path) : "";
  const name = asset.name?.trim() ?? "";
  return (fromPath || name).toLowerCase();
}

export async function relinkAssetToPath(asset: MediaAsset, newPath: string): Promise<MediaAsset> {
  const probe = await probeMedia(newPath);
  return {
    ...asset,
    path: newPath,
    name: mediaBasename(newPath),
    duration: probe.duration_secs,
    width: probe.width,
    height: probe.height,
    sourceFps: probe.video_fps,
    rotationDeg: probe.rotation_deg,
    hasAudio: probe.has_audio,
    hasVideo: probe.has_video,
  };
}

export type BatchRelinkFromFolderResult = {
  updated: MediaAsset[];
  remaining: MediaAsset[];
};

export async function relinkMissingAssetsFromFolder(
  missing: MediaAsset[],
  folderPath: string,
): Promise<BatchRelinkFromFolderResult> {
  const paths = await listMediaFilesInFolder(folderPath);
  const index = indexMediaPathsByBasename(paths);
  const updated: MediaAsset[] = [];
  const remaining: MediaAsset[] = [];

  for (const asset of missing) {
    const key = relinkLookupKey(asset);
    const matchPath = index.get(key);
    if (!matchPath) {
      remaining.push(asset);
      continue;
    }
    updated.push(await relinkAssetToPath(asset, matchPath));
  }

  return { updated, remaining };
}