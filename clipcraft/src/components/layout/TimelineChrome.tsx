import { useState } from "react";
import { BIN_ASSET_DRAG_MIME } from "./MediaBinPanel";
import { clipDuration } from "../../lib/time";
import type { TimelineClip } from "../../types";

type ToolButton = { id: string; label: string; icon: string };

const TOOL_BUTTONS: ToolButton[] = [
  { id: "select", label: "Selection", icon: "↖" },
  { id: "razor", label: "Razor", icon: "✂" },
  { id: "crop", label: "Crop", icon: "▭" },
  { id: "ripple", label: "Ripple edit", icon: "⇄" },
  { id: "text", label: "Text", icon: "T" },
  { id: "link", label: "Link", icon: "🔗" },
];

const TRACK_ROW_H = 48;
const PX_PER_SEC = 80;

export type TimelineChromeProps = {
  clips: TimelineClip[];
  selectedId: string | null;
  playhead: number;
  duration: number;
  onSelect: (id: string) => void;
  onScrub: (t: number) => void;
  /** Split at playhead (shortcut S / legacy razor button). */
  onSlice?: () => void;
  canSlice?: boolean;
  /** Split at a timeline time (razor + click on clip). */
  onSliceAtTime?: (time: number) => void;
  canSliceAtTime?: (time: number) => boolean;
  onDropBinAsset?: (assetId: string, dropTime: number) => void;
};

export function TimelineChrome({
  clips,
  selectedId,
  playhead,
  duration,
  onSelect,
  onScrub,
  onSlice,
  canSlice = false,
  onSliceAtTime,
  canSliceAtTime,
  onDropBinAsset,
}: TimelineChromeProps) {
  const [activeToolId, setActiveToolId] = useState<string>("select");
  const width = Math.max(duration * PX_PER_SEC, 480);
  const razorMode = activeToolId === "razor";

  let offset = 0;
  const blocks = clips.map((clip) => {
    const len = clipDuration(clip);
    const left = offset * PX_PER_SEC;
    const w = Math.max(len * PX_PER_SEC, 24);
    const timelineOffset = offset;
    offset += len;
    return { clip, left, w, timelineOffset, len };
  });

  return (
    <section className="timeline-chrome" aria-label="Timeline">
      <div className="timeline-chrome__toolbar">
        <div className="timeline-tools" role="toolbar" aria-label="Timeline tools">
          {TOOL_BUTTONS.map((tool) => {
            const isRazor = tool.id === "razor";
            const isSelect = tool.id === "select";
            const enabled = isSelect || isRazor;
            const active = activeToolId === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                className={`timeline-tools__btn ${active ? "timeline-tools__btn--active" : ""}`}
                title={
                  isRazor
                    ? `${tool.label} — click a clip to split, or S at playhead`
                    : isSelect
                      ? tool.label
                      : `${tool.label} (coming soon)`
                }
                aria-label={tool.label}
                aria-pressed={enabled ? active : undefined}
                disabled={!enabled}
                onClick={() => {
                  if (isSelect || isRazor) setActiveToolId(tool.id);
                }}
              >
                {tool.icon}
              </button>
            );
          })}
        </div>
        <div className="timeline-chrome__options">
          <button type="button" className="btn btn--compact" disabled>
            16:9 ▾
          </button>
          <button type="button" className="btn btn--compact" disabled>
            Full ▾
          </button>
        </div>
      </div>

      <div className="timeline-chrome__tracks">
        <div className="track-headers" aria-label="Track headers">
          <TrackHeader id="V2" type="video" muted />
          <TrackHeader id="V1" type="video" />
          <TrackHeader id="A1" type="audio" disabled />
          <TrackHeader id="A2" type="audio" disabled />
        </div>
        <div
          className="timeline-chrome__scroll"
          onClick={(e) => {
            const el = e.currentTarget;
            const rect = el.getBoundingClientRect();
            const x = e.clientX - rect.left + el.scrollLeft;
            onScrub(x / PX_PER_SEC);
          }}
        >
          <div
            className="timeline-chrome__lanes"
            style={{ width, minHeight: TRACK_ROW_H * 4 + 12 }}
          >
            <div className="track-lane track-lane--dim" style={{ height: TRACK_ROW_H }} />
            <div
              className="track-lane track-lane--active"
              style={{ height: TRACK_ROW_H }}
              onDragOver={(ev) => {
                if (!onDropBinAsset || !ev.dataTransfer.types.includes(BIN_ASSET_DRAG_MIME)) return;
                ev.preventDefault();
                ev.dataTransfer.dropEffect = "copy";
              }}
              onDrop={(ev) => {
                if (!onDropBinAsset) return;
                const assetId = ev.dataTransfer.getData(BIN_ASSET_DRAG_MIME);
                if (!assetId) return;
                ev.preventDefault();
                ev.stopPropagation();
                const scrollEl = ev.currentTarget.parentElement?.parentElement;
                const rect = ev.currentTarget.getBoundingClientRect();
                const scrollLeft = scrollEl?.scrollLeft ?? 0;
                const x = ev.clientX - rect.left + scrollLeft;
                onDropBinAsset(assetId, x / PX_PER_SEC);
              }}
            >
              {blocks.map(({ clip, left, w, timelineOffset, len }) => (
                <button
                  key={clip.id}
                  type="button"
                  className={`clip-block ${selectedId === clip.id ? "selected" : ""}`}
                  style={{ left, width: w, top: 6 }}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    if (razorMode && onSliceAtTime) {
                      const rect = ev.currentTarget.getBoundingClientRect();
                      const xInClip = ev.clientX - rect.left;
                      const fraction = Math.max(0, Math.min(1, xInClip / w));
                      const splitTime = timelineOffset + fraction * len;
                      if (canSliceAtTime?.(splitTime) ?? true) {
                        onSliceAtTime(splitTime);
                      }
                      return;
                    }
                    onSelect(clip.id);
                  }}
                  title={clip.label}
                >
                  <span className="clip-label">{clip.label}</span>
                </button>
              ))}
              {duration > 0 && (
                <div className="playhead" style={{ left: playhead * PX_PER_SEC }} aria-hidden />
              )}
            </div>
            <div
              className="track-lane track-lane--disabled"
              style={{ height: TRACK_ROW_H }}
              aria-label="A1 disabled"
            />
            <div className="track-lane track-lane--dim" style={{ height: TRACK_ROW_H }} />
          </div>
        </div>
      </div>

      <footer className="timeline-chrome__footer">
        <label className="timeline-footer-stub">
          <span>Zoom</span>
          <input type="range" min={50} max={150} defaultValue={87} disabled />
          <span className="timeline-footer-stub__value">87%</span>
        </label>
        <label className="timeline-footer-stub timeline-footer-stub--toggle">
          <span>Snapping</span>
          <input type="checkbox" defaultChecked disabled />
        </label>
        {!razorMode && onSlice && (
          <button
            type="button"
            className="btn btn--compact"
            disabled={!canSlice}
            title="Split at playhead (S)"
            onClick={() => {
              if (canSlice) onSlice();
            }}
          >
            Split at playhead
          </button>
        )}
      </footer>
    </section>
  );
}

function TrackHeader({
  id,
  type,
  disabled,
  muted,
}: {
  id: string;
  type: "video" | "audio";
  disabled?: boolean;
  muted?: boolean;
}) {
  return (
    <div
      className={`track-header ${disabled ? "track-header--disabled" : ""} ${muted ? "track-header--dim" : ""}`}
    >
      <span className="track-header__id">{id}</span>
      <span className="track-header__icons">
        <button type="button" className="track-header__icon" disabled aria-label="Lock">
          🔒
        </button>
        <button
          type="button"
          className="track-header__icon"
          disabled
          aria-label={type === "video" ? "Visibility" : "Mute"}
        >
          {type === "video" ? "👁" : "🔊"}
        </button>
      </span>
    </div>
  );
}