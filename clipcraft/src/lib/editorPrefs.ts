import type { DeleteMode } from "../types";

const DELETE_MODE_KEY = "clipcraft.defaultDeleteMode";

export function readDefaultDeleteMode(): DeleteMode {
  try {
    const raw = localStorage.getItem(DELETE_MODE_KEY);
    if (raw === "lift" || raw === "ripple") return raw;
  } catch {
    /* ignore */
  }
  return "lift";
}

export function writeDefaultDeleteMode(mode: DeleteMode): void {
  try {
    localStorage.setItem(DELETE_MODE_KEY, mode);
  } catch {
    /* ignore */
  }
}