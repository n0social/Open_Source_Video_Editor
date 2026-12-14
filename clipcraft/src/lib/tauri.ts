import { invoke } from "@tauri-apps/api/core";
import { convertFileSrc } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { open, save } from "@tauri-apps/plugin-dialog";
import { timelineClipToExportWire } from "../clip-schema";
import type {
  ExportFinishedPayload,
  ExportProgress,
  ExportQuality,
  ExportStartedPayload,
  TimelineClip,
} from "../types";

/** Required audio extensions for the import file picker (M-4). */
export const PICK_MEDIA_AUDIO_EXTENSIONS = [
  "mp3",
  "wav",
  "aac",
  "m4a",
  "flac",
  "ogg",
] as const;

export function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function mediaSrc(path: string): string {
  if (!path) return "";
  if (isTauri()) {
    return convertFileSrc(path);
  }
  if (/^https?:\/\//i.test(path) || path.startsWith("blob:")) {
    return path;
  }
<<<<<<< HEAD
=======
  // Browser dev: raw filesystem paths are not valid video src (Vite may serve index.html).
>>>>>>> origin/cursor/v11-source-io-8a33
  return "";
}

export async function probeMedia(path: string): Promise<{
  duration_secs: number;
  width?: number;
  height?: number;
  has_audio: boolean;
  has_video: boolean;
}> {
  return invoke("ffmpeg_probe", { path });
}

export async function getFfmpegVersion(): Promise<string> {
  try {
    return await invoke<string>("ffmpeg_version_info");
  } catch {
    return "Unavailable (browser preview)";
  }
}

export async function pickMediaFiles(): Promise<string[]> {
  const selected = await open({
    multiple: true,
    directory: false,
    filters: [
      {
        name: "Video",
        extensions: ["mp4", "mov", "mkv", "webm", "avi", "m4v"],
      },
      {
        name: "Audio",
        extensions: [...PICK_MEDIA_AUDIO_EXTENSIONS],
      },
    ],
  });
  if (selected === null) return [];
  if (Array.isArray(selected)) {
    return selected.filter((p): p is string => typeof p === "string");
  }
  return [selected];
}

export async function pickExportPath(): Promise<string | null> {
  const path = await save({
    filters: [{ name: "MP4 video", extensions: ["mp4"] }],
    defaultPath: "clipcraft-export.mp4",
  });
  if (path === null) return null;
  return path;
}

export async function exportTimeline(
  clips: TimelineClip[],
  outputPath: string,
  quality: ExportQuality,
): Promise<void> {
  await invoke("export_project", {
    request: {
      clips: clips.map((c) => timelineClipToExportWire(c)),
      output_path: outputPath,
      quality:
        quality === "high"
          ? "high"
          : quality === "compact"
            ? "compact"
            : "balanced",
    },
  });
}

export function onExportProgress(
  handler: (p: ExportProgress) => void,
): Promise<UnlistenFn> {
  return listen<ExportProgress>("export-progress", (event) => {
    handler(event.payload);
  });
}

export function onExportStarted(
  handler: (p: ExportStartedPayload) => void,
): Promise<UnlistenFn> {
  return listen<ExportStartedPayload>("export-started", (event) => {
    handler(event.payload);
  });
}

export function onExportFinished(
  handler: (p: ExportFinishedPayload) => void,
): Promise<UnlistenFn> {
  return listen<ExportFinishedPayload>("export-finished", (event) => {
    handler(event.payload);
  });
}