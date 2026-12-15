import { invoke } from "@tauri-apps/api/core";
import { convertFileSrc } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { open, save } from "@tauri-apps/plugin-dialog";
import {
  textClipToExportOverlayWire,
  timelineClipToExportOverlayWire,
  type ExportTransitionWire,
} from "../clip-schema";
import { exportOverlaySegments } from "./v2Track";
import { exportableTransitions, transitionDurationSecs } from "./transitions";
import { buildPrimaryExportClips } from "./exportBuild";
import type { A1TrackItem, TimelineTrackItem, TimelineTransition } from "../types";
import type {
  ExportFinishedPayload,
  ExportProgress,
  ExportQuality,
  ExportStartedPayload,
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
  // Browser dev: raw filesystem paths are not valid video src (Vite may serve index.html).
  return "";
}

export async function probeMedia(path: string): Promise<{
  duration_secs: number;
  width?: number;
  height?: number;
  video_fps?: number;
  rotation_deg?: number;
  has_audio: boolean;
  has_video: boolean;
}> {
  return invoke("ffmpeg_probe", { path });
}

export async function fetchAudioPeaks(sourcePath: string): Promise<number[]> {
  return invoke<number[]>("ffmpeg_audio_peaks", { path: sourcePath });
}

export async function extractClipThumbnail(
  sourcePath: string,
  atSecs = 0.1,
): Promise<string | null> {
  if (!isTauri() || !sourcePath) return null;
  try {
    const path = await invoke<string>("ffmpeg_clip_thumbnail", {
      path: sourcePath,
      atSecs,
    });
    return mediaSrc(path);
  } catch {
    return null;
  }
}

export async function getFfmpegVersion(): Promise<string> {
  try {
    return await invoke<string>("ffmpeg_version_info");
  } catch {
    return "Unavailable (browser preview)";
  }
}

export async function pickRelinkMediaFile(): Promise<string | null> {
  const selected = await open({
    multiple: false,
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
  if (selected === null) return null;
  if (Array.isArray(selected)) {
    const first = selected[0];
    return typeof first === "string" ? first : null;
  }
  return selected;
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

export async function pickExportPath(defaultPath = "renderedit-export.mp4"): Promise<string | null> {
  const path = await save({
    filters: [{ name: "MP4 video", extensions: ["mp4"] }],
    defaultPath,
  });
  if (path === null) return null;
  return path;
}

const PRJ_FILTER = {
  name: "RenderEdit Studio project",
  extensions: ["prj"],
};

const LEGACY_OSEPROJ_FILTER = {
  name: "Legacy project (.oseproj)",
  extensions: ["oseproj"],
};

export async function pickOpenProjectPath(): Promise<string | null> {
  const selected = await open({
    multiple: false,
    directory: false,
    filters: [PRJ_FILTER, LEGACY_OSEPROJ_FILTER],
  });
  if (selected === null) return null;
  if (Array.isArray(selected)) {
    const first = selected[0];
    return typeof first === "string" ? first : null;
  }
  return selected;
}

/** @deprecated Use {@link pickOpenProjectPath} */
export const pickOpenOseprojPath = pickOpenProjectPath;

export async function pickSaveProjectPath(
  defaultPath?: string,
): Promise<string | null> {
  const path = await save({
    filters: [PRJ_FILTER],
    defaultPath: defaultPath ?? "untitled.prj",
  });
  if (path === null) return null;
  return path.endsWith(".prj") ? path : `${path}.prj`;
}

/** @deprecated Use {@link pickSaveProjectPath} */
export const pickSaveOseprojPath = pickSaveProjectPath;

export async function readTextFile(path: string): Promise<string> {
  return invoke<string>("read_text_file", { path });
}

export async function writeTextFile(path: string, contents: string): Promise<void> {
  await invoke("write_text_file", { path, contents });
}


export type ExportTimelineOptions = {
  normalizePeak?: boolean;
  transitions?: TimelineTransition[];
  v2Track?: TimelineTrackItem[];
  v2Visible?: boolean;
  rangeStartSecs?: number | null;
  rangeEndSecs?: number | null;
};

export async function exportTimeline(
  track: TimelineTrackItem[],
  a1Track: A1TrackItem[],
  outputPath: string,
  quality: ExportQuality,
  sequence: { width: number; height: number; fps: number; matchSourceFps?: boolean },
  options: ExportTimelineOptions = {},
): Promise<void> {
  const {
    normalizePeak = false,
    transitions = [],
    v2Track = [],
    v2Visible = true,
    rangeStartSecs = null,
    rangeEndSecs = null,
  } = options;
  const { clips, a1Mix } = buildPrimaryExportClips(track, a1Track);
  const v2Overlays = v2Visible
  ? exportOverlaySegments(v2Track).map((seg) =>
      seg.kind === "text"
        ? textClipToExportOverlayWire(seg.clip, seg.timelineStart)
        : timelineClipToExportOverlayWire(seg.clip, seg.timelineStart),
    )
    : [];
  const transitionsWire: ExportTransitionWire[] = exportableTransitions(track, transitions).map(
    (t) => ({
      leading_clip_id: t.leadingClipId,
      trailing_clip_id: t.trailingClipId,
      duration_secs: transitionDurationSecs(t, sequence.fps),
      transition_type: t.type,
    }),
  );
  await invoke("export_project", {
    request: {
      clips,
      a1_mix: a1Mix,
      v2_overlays: v2Overlays,
      transitions: transitionsWire,
      output_path: outputPath,
      quality:
        quality === "high"
          ? "high"
          : quality === "compact"
            ? "compact"
            : "balanced",
      sequence: {
        width: sequence.width,
        height: sequence.height,
        fps: sequence.fps,
        match_source_fps: sequence.matchSourceFps !== false,
      },
      normalize_peak: normalizePeak,
      ...(rangeStartSecs != null && rangeEndSecs != null
        ? { range_start_secs: rangeStartSecs, range_end_secs: rangeEndSecs }
        : {}),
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