import { invoke } from "@tauri-apps/api/core";
import { isTauri } from "./tauri";

export async function readAppDataText(fileName: string): Promise<string | null> {
  if (!isTauri()) return null;
  try {
    const text = await invoke<string>("read_app_data_file", { name: fileName });
    return text.length > 0 ? text : null;
  } catch {
    return null;
  }
}

export async function writeAppDataText(fileName: string, contents: string): Promise<void> {
  if (!isTauri()) return;
  await invoke("write_app_data_file", { name: fileName, contents });
}

export async function readAppDataJson<T>(fileName: string, fallback: T): Promise<T> {
  const text = await readAppDataText(fileName);
  if (!text) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

export async function writeAppDataJson(fileName: string, value: unknown): Promise<void> {
  const body = `${JSON.stringify(value, null, 2)}\n`;
  await writeAppDataText(fileName, body);
}

export async function pathExists(path: string): Promise<boolean> {
  if (!isTauri()) return false;
  return invoke<boolean>("path_exists", { path });
}

export async function pathModifiedTimeMs(path: string): Promise<number | null> {
  if (!isTauri()) return null;
  const ms = await invoke<number | null>("path_modified_time_ms", { path });
  return ms ?? null;
}
