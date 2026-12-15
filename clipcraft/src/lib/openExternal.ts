import { openUrl } from "@tauri-apps/plugin-opener";
import { isTauri } from "./tauri";

/** Open an https URL in the system default browser (Tauri) or a new tab (web dev). */
export async function openInSystemBrowser(url: string): Promise<void> {
  if (isTauri()) {
    await openUrl(url);
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}