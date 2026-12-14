import {
  DEFAULT_TITLE_STYLE,
  type TextTimelineClip,
  type TitleClipStyle,
} from "../types";

export function newTextClip(durationSecs: number, id: string): TextTimelineClip {
  const duration = Math.max(1, durationSecs);
  return {
    id,
    kind: "text",
    label: "Title",
    trimIn: 0,
    trimOut: duration,
    style: { ...DEFAULT_TITLE_STYLE },
  };
}

export function patchTextStyle(
  clip: TextTimelineClip,
  patch: Partial<TitleClipStyle>,
): TextTimelineClip {
  return { ...clip, style: { ...clip.style, ...patch } };
}