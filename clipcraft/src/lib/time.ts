export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const f = Math.floor((seconds % 1) * 100);
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }
  return `${m}:${s.toString().padStart(2, "0")}.${f.toString().padStart(2, "0")}`;
}

export function clipDuration(clip: { trimIn: number; trimOut: number }): number {
  return Math.max(0, clip.trimOut - clip.trimIn);
}

export function totalTimelineDuration(clips: { trimIn: number; trimOut: number }[]): number {
  return clips.reduce((sum, c) => sum + clipDuration(c), 0);
}