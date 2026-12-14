import { readAppDataJson, writeAppDataJson } from "./appStorage";

const PREFS_FILE = "prefs.json";

type AppPrefs = {
  lastExportPath?: string;
  lastProjectSaveAt?: string;
  lastProjectSavePath?: string;
};

export async function recordProjectDiskSave(path: string): Promise<void> {
  const prefs = await readAppDataJson<AppPrefs>(PREFS_FILE, {});
  await writeAppDataJson(PREFS_FILE, {
    ...prefs,
    lastProjectSaveAt: new Date().toISOString(),
    lastProjectSavePath: path,
  });
}

export async function readLastProjectSaveAt(): Promise<string | null> {
  const prefs = await readAppDataJson<AppPrefs>(PREFS_FILE, {});
  return prefs.lastProjectSaveAt ?? null;
}