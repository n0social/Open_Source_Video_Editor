import { readAppDataJson, writeAppDataJson } from "./appStorage";
import type { ExportQuality } from "../types";

const PREFS_FILE = "prefs.json";

type ExportPrefs = {
  lastExportPath?: string;
  /** True while an export encode is running; left set if the app exits before `markExportSessionEnded`. */
  exportInProgress?: boolean;
  defaultExportQuality?: ExportQuality;
  defaultNormalizePeak?: boolean;
  defaultWriteChapters?: boolean;
};

const EXPORT_QUALITIES: ExportQuality[] = ["high", "balanced", "compact"];

function normalizeExportQuality(raw: unknown): ExportQuality {
  if (typeof raw === "string" && EXPORT_QUALITIES.includes(raw as ExportQuality)) {
    return raw as ExportQuality;
  }
  return "balanced";
}

export type ExportDefaults = {
  quality: ExportQuality;
  normalizePeak: boolean;
  writeChapters: boolean;
  lastExportPath: string | null;
};

export async function readExportDefaults(): Promise<ExportDefaults> {
  const prefs = await readAppDataJson<ExportPrefs>(PREFS_FILE, {});
  return {
    quality: normalizeExportQuality(prefs.defaultExportQuality),
    normalizePeak: Boolean(prefs.defaultNormalizePeak),
    writeChapters: Boolean(prefs.defaultWriteChapters),
    lastExportPath: prefs.lastExportPath ?? null,
  };
}

export async function writeExportDefaults(
  patch: Partial<Pick<ExportDefaults, "quality" | "normalizePeak" | "writeChapters">>,
): Promise<void> {
  const prefs = await readAppDataJson<ExportPrefs>(PREFS_FILE, {});
  await writeAppDataJson(PREFS_FILE, {
    ...prefs,
    ...(patch.quality !== undefined
      ? { defaultExportQuality: normalizeExportQuality(patch.quality) }
      : {}),
    ...(patch.normalizePeak !== undefined
      ? { defaultNormalizePeak: patch.normalizePeak }
      : {}),
    ...(patch.writeChapters !== undefined ? { defaultWriteChapters: patch.writeChapters } : {}),
  });
}

function parentDir(filePath: string): string | null {
  const idx = Math.max(filePath.lastIndexOf("/"), filePath.lastIndexOf("\\"));
  if (idx <= 0) return null;
  return filePath.slice(0, idx);
}

export async function defaultExportSavePath(): Promise<string> {
  const prefs = await readAppDataJson<ExportPrefs>(PREFS_FILE, {});
  const last = prefs.lastExportPath;
  if (last) {
    const dir = parentDir(last);
    if (dir) {
      const sep = last.includes("\\") ? "\\" : "/";
      return `${dir}${sep}renderedit-export.mp4`;
    }
  }
  return "renderedit-export.mp4";
}

export async function rememberLastExportPath(outputPath: string): Promise<void> {
  const prefs = await readAppDataJson<ExportPrefs>(PREFS_FILE, {});
  await writeAppDataJson(PREFS_FILE, { ...prefs, lastExportPath: outputPath });
}


export async function markExportSessionStarted(): Promise<void> {
  const prefs = await readAppDataJson<ExportPrefs>(PREFS_FILE, {});
  await writeAppDataJson(PREFS_FILE, { ...prefs, exportInProgress: true });
}

export async function markExportSessionEnded(): Promise<void> {
  const prefs = await readAppDataJson<ExportPrefs>(PREFS_FILE, {});
  const { exportInProgress: _drop, ...rest } = prefs;
  await writeAppDataJson(PREFS_FILE, rest);
}

/** Clears a stuck export flag and reports whether the previous session likely ended mid-encode. */
export async function consumeExportInterruptedFlag(): Promise<boolean> {
  const prefs = await readAppDataJson<ExportPrefs>(PREFS_FILE, {});
  if (!prefs.exportInProgress) return false;
  const { exportInProgress: _drop, ...rest } = prefs;
  await writeAppDataJson(PREFS_FILE, rest);
  return true;
}
