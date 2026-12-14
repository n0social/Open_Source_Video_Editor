import {
  editorSnapshotToOseproj,
  serializeOseproj,
  type OseprojDocument,
} from "../oseproj";
import { pathExists, pathModifiedTimeMs, readAppDataJson, writeAppDataJson } from "./appStorage";
import {
  loadProjectFromRecoveryDocument,
  type LoadedProject,
  type ProjectIoContext,
} from "./project-io";
import { consumeExportInterruptedFlag } from "./exportPrefs";
import { readLastProjectSaveAt } from "./projectSavePrefs";
import { isTauri } from "./tauri";

/** Interval for background recovery snapshots (editor session). */
export const AUTOSAVE_INTERVAL_MS = 120_000;

const RECOVERY_FILE = "recovery-snapshot.json";

export type RecoverySnapshotFile = {
  version: 1;
  savedAt: string;
  projectPath: string | null;
  document: OseprojDocument;
};

async function readRecoveryFile(): Promise<RecoverySnapshotFile | null> {
  const body = await readAppDataJson<RecoverySnapshotFile | null>(RECOVERY_FILE, null);
  if (!body || body.version !== 1 || !body.document || !body.savedAt) return null;
  return body;
}

export async function writeRecoverySnapshot(ctx: ProjectIoContext): Promise<void> {
  if (!isTauri()) return;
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
  const payload: RecoverySnapshotFile = {
    version: 1,
    savedAt: new Date().toISOString(),
    projectPath: ctx.projectPath,
    document: JSON.parse(serializeOseproj(doc)) as OseprojDocument,
  };
  await writeAppDataJson(RECOVERY_FILE, payload);
}

export async function clearRecoverySnapshot(): Promise<void> {
  if (!isTauri()) return;
  await writeAppDataJson(RECOVERY_FILE, null);
}

export type RecoveryOffer = {
  savedAt: string;
  title: string;
  projectPath: string | null;
  endedDuringExport?: boolean;
};

async function recoveryIsNewerThanLastSave(
  recovery: RecoverySnapshotFile,
): Promise<boolean> {
  const recoveryTime = Date.parse(recovery.savedAt);
  if (Number.isNaN(recoveryTime)) return false;

  if (recovery.projectPath && (await pathExists(recovery.projectPath))) {
    const mtime = await pathModifiedTimeMs(recovery.projectPath);
    if (mtime != null && recoveryTime > mtime) return true;
  }

  const lastSaveAt = await readLastProjectSaveAt();
  if (lastSaveAt) {
    const saveTime = Date.parse(lastSaveAt);
    if (!Number.isNaN(saveTime) && recoveryTime > saveTime) return true;
    return false;
  }

  // Unsaved / new session with no disk save baseline — offer recovery if present.
  return true;
}

export async function loadRecoveryOffer(): Promise<RecoveryOffer | null> {
  if (!isTauri()) return null;
  const endedDuringExport = await consumeExportInterruptedFlag();
  const recovery = await readRecoveryFile();
  if (!recovery) return null;
  if (!(await recoveryIsNewerThanLastSave(recovery))) return null;
  const title =
    typeof recovery.document.meta?.title === "string"
      ? recovery.document.meta.title
      : "Recovered project";
  return {
    savedAt: recovery.savedAt,
    title,
    projectPath: recovery.projectPath,
    ...(endedDuringExport ? { endedDuringExport: true } : {}),
  };
}

export async function loadRecoveryProject(): Promise<LoadedProject | null> {
  if (!isTauri()) return null;
  const recovery = await readRecoveryFile();
  if (!recovery) return null;
  return loadProjectFromRecoveryDocument(recovery.document, recovery.projectPath);
}