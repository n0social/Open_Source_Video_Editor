import {
  editorSnapshotToOseproj,
  oseprojToEditorSnapshot,
  parseOseprojDocument,
  serializeOseproj,
  type EditorProjectSnapshot,
  type OseprojSequence,
} from "../oseproj";
import type {
  A1TrackItem,
  MediaAsset,
  SequenceExportRange,
  SequenceMarker,
  TimelineTrackItem,
  VideoTrackFlags,
} from "../types";
import {
  isTauri,
  pickOpenProjectPath,
  pickSaveProjectPath,
  probeMedia,
  readTextFile,
  writeTextFile,
} from "./tauri";

export type LoadedProject = EditorProjectSnapshot & { projectPath: string };

export type ProjectIoContext = {
  title: string;
  sequence: OseprojSequence;
  assets: MediaAsset[];
  clips: TimelineTrackItem[];
  v2Clips: TimelineTrackItem[];
  videoTrackFlags: VideoTrackFlags;
  a1Clips: A1TrackItem[];
  a1Solo?: boolean;
  transitions?: EditorProjectSnapshot["transitions"];
  markers: SequenceMarker[];
  exportRange: SequenceExportRange;
  projectPath: string | null;
};

async function refreshAssetsFromDisk(assets: MediaAsset[]): Promise<MediaAsset[]> {
  const out: MediaAsset[] = [];
  for (const asset of assets) {
    try {
      const probe = await probeMedia(asset.path);
      out.push({
        ...asset,
        duration: probe.duration_secs,
        width: probe.width,
        height: probe.height,
        hasAudio: probe.has_audio,
        hasVideo: probe.has_video,
      });
    } catch {
      out.push(asset);
    }
  }
  return out;
}

export async function openProjectFromDialog(): Promise<LoadedProject | null> {
  if (!isTauri()) throw new Error("Open project requires the RenderEdit Studio desktop app.");
  const path = await pickOpenProjectPath();
  if (!path) return null;
  return openProjectFile(path);
}

export async function openProjectFile(path: string): Promise<LoadedProject> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await readTextFile(path));
  } catch {
    throw new Error("Project file is not valid JSON.");
  }
  const snapshot = oseprojToEditorSnapshot(parseOseprojDocument(parsed));
  snapshot.assets = await refreshAssetsFromDisk(snapshot.assets);
  return { ...snapshot, projectPath: path };
}

export async function saveProjectAs(ctx: ProjectIoContext): Promise<{ path: string } | null> {
  if (!isTauri()) throw new Error("Save project requires the RenderEdit Studio desktop app.");
  const path = await pickSaveProjectPath(ctx.projectPath ?? undefined);
  if (!path) return null;
  await writeProjectToPath(ctx, path);
  return { path };
}

export async function saveProject(ctx: ProjectIoContext): Promise<{ path: string } | null> {
  if (!ctx.projectPath) return saveProjectAs(ctx);
  await writeProjectToPath(ctx, ctx.projectPath);
  return { path: ctx.projectPath };
}

async function writeProjectToPath(ctx: ProjectIoContext, path: string): Promise<void> {
  const doc = editorSnapshotToOseproj({
    title: ctx.title,
    sequence: ctx.sequence,
    assets: ctx.assets,
    clips: ctx.clips,
    v2Clips: ctx.v2Clips,
    videoTrackFlags: ctx.videoTrackFlags,
    a1Clips: ctx.a1Clips,
    a1Solo: ctx.a1Solo,
    transitions: ctx.transitions,
    markers: ctx.markers,
    exportRange: ctx.exportRange,
  });
  await writeTextFile(path, serializeOseproj(doc));
}
