import type { MediaAsset } from "../types";
import { probeMedia } from "./tauri";

function basename(path: string): string {
  const parts = path.split(/[/\\]/);
  return parts[parts.length - 1] || path;
}

export async function relinkAssetToPath(asset: MediaAsset, newPath: string): Promise<MediaAsset> {
  const probe = await probeMedia(newPath);
  return {
    ...asset,
    path: newPath,
    name: basename(newPath),
    duration: probe.duration_secs,
    width: probe.width,
    height: probe.height,
    sourceFps: probe.video_fps,
    rotationDeg: probe.rotation_deg,
    hasAudio: probe.has_audio,
    hasVideo: probe.has_video,
  };
}