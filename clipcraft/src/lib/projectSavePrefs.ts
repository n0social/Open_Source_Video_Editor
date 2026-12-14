import { readAppDataJson, writeAppDataJson } from "./appStorage";

const PREFS_FILE = "prefs.json";

/** Minutes between recovery autosaves while editing; `0` disables autosave. */
export const DEFAULT_AUTOSAVE_INTERVAL_MINUTES = 2;

const AUTOSAVE_INTERVAL_CHOICES = [0, 1, 2, 5, 10] as const;

export type AutosaveIntervalMinutes = (typeof AUTOSAVE_INTERVAL_CHOICES)[number];

export const AUTOSAVE_INTERVAL_OPTIONS: ReadonlyArray<{
  minutes: AutosaveIntervalMinutes;
  label: string;
}> = [
  { minutes: 0, label: "Off" },
  { minutes: 1, label: "Every 1 minute" },
  { minutes: 2, label: "Every 2 minutes" },
  { minutes: 5, label: "Every 5 minutes" },
  { minutes: 10, label: "Every 10 minutes" },
];

type AppPrefs = {
  lastExportPath?: string;
  lastProjectSaveAt?: string;
  lastProjectSavePath?: string;
  autosaveIntervalMinutes?: number;
};

function normalizeAutosaveIntervalMinutes(raw: unknown): AutosaveIntervalMinutes {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return DEFAULT_AUTOSAVE_INTERVAL_MINUTES;
  }
  const rounded = Math.round(raw);
  if ((AUTOSAVE_INTERVAL_CHOICES as readonly number[]).includes(rounded)) {
    return rounded as AutosaveIntervalMinutes;
  }
  return DEFAULT_AUTOSAVE_INTERVAL_MINUTES;
}

export function autosaveIntervalMsFromMinutes(minutes: number): number | null {
  if (minutes <= 0) return null;
  return minutes * 60_000;
}

export async function readAutosaveIntervalMinutes(): Promise<AutosaveIntervalMinutes> {
  const prefs = await readAppDataJson<AppPrefs>(PREFS_FILE, {});
  return normalizeAutosaveIntervalMinutes(prefs.autosaveIntervalMinutes);
}

export async function writeAutosaveIntervalMinutes(
  minutes: AutosaveIntervalMinutes,
): Promise<void> {
  const prefs = await readAppDataJson<AppPrefs>(PREFS_FILE, {});
  await writeAppDataJson(PREFS_FILE, {
    ...prefs,
    autosaveIntervalMinutes: normalizeAutosaveIntervalMinutes(minutes),
  });
}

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
