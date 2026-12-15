import type { CSSProperties } from "react";
import type { TransitionType } from "./transitionCatalog";
import { isTimelineClip } from "./timelineTrack";
import { buildV1TimelineLayout, type TimelineLayoutBlock } from "./transitions";
import type { TimelineClip, TimelineTrackItem, TimelineTransition } from "../types";

export type ProgramClipHit = {
  clip: TimelineClip;
  timelineOffset: number;
  sourceTime: number;
};

export type TransitionPreviewBlend = {
  mode: "blend";
  outgoing: ProgramClipHit;
  incoming: ProgramClipHit;
  transition: TimelineTransition;
  progress: number;
};

export type TransitionPreview = { mode: "single" } | TransitionPreviewBlend;

export function transitionPreviewShowsApproximateBadge(type: TransitionType): boolean {
  return type !== "crossDissolve";
}

function blockForClipId(
  blocks: ReturnType<typeof buildV1TimelineLayout>["blocks"],
  clipId: string,
) {
  return blocks.find((b) => isTimelineClip(b.item) && b.item.id === clipId);
}

function hitFromBlock(block: TimelineLayoutBlock, time: number): ProgramClipHit | null {
  if (!isTimelineClip(block.item)) return null;
  const localTime = time - block.timelineOffset;
  if (localTime < -1e-6 || localTime > block.len + 1e-6) return null;
  return {
    clip: block.item,
    timelineOffset: block.timelineOffset,
    sourceTime: block.item.trimIn + Math.max(0, localTime),
  };
}

export function transitionPreviewAtTime(
  items: TimelineTrackItem[],
  time: number,
  transitions: TimelineTransition[],
  sequenceFps: number,
): TransitionPreview {
  const { blocks, transitionViews } = buildV1TimelineLayout(items, transitions, sequenceFps);

  for (const { transition } of transitionViews) {
    const leadingBlock = blockForClipId(blocks, transition.leadingClipId);
    const trailingBlock = blockForClipId(blocks, transition.trailingClipId);
    if (!leadingBlock || !trailingBlock) continue;

    const durationSecs = transition.durationFrames / Math.max(sequenceFps, 1e-6);
    const overlapStart = trailingBlock.timelineOffset;
    const overlapEnd = overlapStart + durationSecs;
    if (time < overlapStart - 1e-6 || time > overlapEnd + 1e-6) continue;

    const progress = Math.min(1, Math.max(0, (time - overlapStart) / durationSecs));
    const outgoing = hitFromBlock(leadingBlock, time);
    const incoming = hitFromBlock(trailingBlock, time);
    if (!outgoing || !incoming) continue;

    return { mode: "blend", outgoing, incoming, transition, progress };
  }

  return { mode: "single" };
}

export function wipeIncomingClipPath(type: TransitionType, progress: number): string | undefined {
  const p = Math.min(1, Math.max(0, progress));
  const hide = (1 - p) * 100;
  switch (type) {
    case "wipeLeft":
      return `inset(0 ${hide}% 0 0)`;
    case "wipeRight":
      return `inset(0 0 0 ${hide}%)`;
    case "wipeUp":
      return `inset(${hide}% 0 0 0)`;
    case "wipeDown":
      return `inset(0 0 ${hide}% 0)`;
    default:
      return undefined;
  }
}

function dipBrightness(progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  return 1 - 0.85 * Math.sin(Math.PI * p);
}

export function transitionLayerStyles(
  role: "outgoing" | "incoming",
  type: TransitionType,
  progress: number,
): CSSProperties {
  const p = Math.min(1, Math.max(0, progress));

  if (type === "crossDissolve") {
    return { opacity: role === "outgoing" ? 1 - p : p };
  }
  if (type === "dipToBlack") {
    return { filter: `brightness(${dipBrightness(p)})` };
  }
  if (role === "outgoing") {
    return { opacity: 1 };
  }
  const wipe = wipeIncomingClipPath(type, p);
  if (wipe) {
    return { clipPath: wipe, WebkitClipPath: wipe };
  }
  if (type === "irisOpen") {
    const path = `circle(${p * 75}% at 50% 50%)`;
    return { clipPath: path, WebkitClipPath: path };
  }
  return { opacity: p };
}
