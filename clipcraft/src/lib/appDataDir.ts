import { invoke } from "@tauri-apps/api/core";
import { revealItemInDir } from "@tauri-apps/plugin-opener";

export async function revealAppDataFolder(): Promise<void> {
  const dir = await invoke<string>("get_app_data_dir");
  await revealItemInDir(dir);
}