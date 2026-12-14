import type { OseprojSequence } from "../oseproj";

export type ProgramMonitorFit = "fit" | "full";

export type SequencePreset = {
  id: string;
  label: string;
  width: number;
  height: number;
  fps: number;
};

export const SEQUENCE_ASPECT_PRESETS: SequencePreset[] = [
  { id: "hd-1080p", label: "16:9 · 1920×1080", width: 1920, height: 1080, fps: 30 },
  { id: "hd-720p", label: "16:9 · 1280×720", width: 1280, height: 720, fps: 30 },
  { id: "uhd-4k", label: "16:9 · 3840×2160", width: 3840, height: 2160, fps: 30 },
  { id: "vertical-1080", label: "9:16 · 1080×1920", width: 1080, height: 1920, fps: 30 },
  { id: "square-1080", label: "1:1 · 1080×1080", width: 1080, height: 1080, fps: 30 },
];

export const DEFAULT_PROGRAM_FIT: ProgramMonitorFit = "fit";

export function sequencePresetLabel(seq: OseprojSequence): string {
  const match = SEQUENCE_ASPECT_PRESETS.find(
    (p) => p.width === seq.width && p.height === seq.height && p.fps === seq.fps,
  );
  if (match) return match.label.split("·")[0]?.trim() ?? "16:9";
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const g = gcd(seq.width, seq.height);
  return `${seq.width / g}:${seq.height / g}`;
}

export function applySequencePreset(
  seq: OseprojSequence,
  preset: SequencePreset,
): OseprojSequence {
  return {
    ...seq,
    width: preset.width,
    height: preset.height,
    fps: preset.fps,
  };
}

export function programFitFromSequence(seq: OseprojSequence): ProgramMonitorFit {
  return seq.programFit ?? DEFAULT_PROGRAM_FIT;
}

export function safeMarginsFromSequence(seq: OseprojSequence): boolean {
  return seq.showSafeMargins ?? false;
}

/** Title safe 90% / action safe 95% (centered). */
export function safeMarginPercents(): { title: number; action: number } {
  return { title: 90, action: 95 };
}