import { clipDuration } from "../../lib/time";
import type { TimelineClip } from "../../types";

type ToolButton = { id: string; label: string; icon: string; active?: boolean };

const TOOL_BUTTONS: ToolButton[] = [
  { id: "select", label: "Selection", icon: "↖", active: true },
  { id: "razor", label: "Razor", icon: "✂" },
  { id: "crop", label: "Crop", icon: "▭" },
  { id: "ripple", label: "Ripple edit", icon: "⇄" },
  { id: "text", label: "Text", icon: "T" },
  { id: "link", label: "Link", icon: "🔗" },
];

const TRACK_ROW_H = 48;

export type TimelineChromeProps = {
  clips: TimelineClip[];
  selectedId: string | null;
  playhead: number;
  duration: number;
  onSelect: (id: string) => void;
  onScrub: (t: number) => void;
  /** Split at playhead when razor tool is used (stub: same as shortcut S). */
  onSlice?: () => void;
  canSlice?: boolean;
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
}: TimelineChromeProps) {
  const width = Math.max(duration * 80, 480);

  let offset = 0;
  const blocks = clips.map((clip) => {
    const len = clipDuration(clip);
    const left = offset * 80;
    const w = Math.max(len * 80, 24);
    offset += len;
    return { clip, left, w };
  });

  return (
    <section className="timeline-chrome" aria-label="Timeline">
      <div className="timeline-chrome__toolbar">
        <div className="timeline-tools" role="toolbar" aria-label="Timeline tools">
          {TOOL_BUTTONS.map((tool) => {
            const isRazor = tool.id === "razor";
            const enabled = tool.active || (isRazor && !!onSlice);
            return (
              <button
                key={tool.id}
                type="button"
                className={`timeline-tools__btn ${tool.active ? "timeline-tools__btn--active" : ""}`}
                title={
                  isRazor && onSlice ? `${tool.label} — split at playhead (S)` : tool.label
                }
                aria-label={tool.label}
                disabled={!enabled || (isRazor && !canSlice)}
                onClick={
                  isRazor && onSlice
                    ? () => {
                        if (canSlice) onSlice();
                      }
                    : undefined
                }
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
            onScrub(x / 80);
          }}
        >
          <div
            className="timeline-chrome__lanes"
            style={{ width, minHeight: TRACK_ROW_H * 4 + 12 }}
          >
            <div className="track-lane track-lane--dim" style={{ height: TRACK_ROW_H }} />
            <div className="track-lane track-lane--active" style={{ height: TRACK_ROW_H }}>
              {blocks.map(({ clip, left, w }) => (
                <button
                  key={clip.id}
                  type="button"
                  className={`clip-block ${selectedId === clip.id ? "selected" : ""}`}
                  style={{ left, width: w, top: 6 }}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    onSelect(clip.id);
                  }}
                  title={clip.label}
                >
                  <span className="clip-label">{clip.label}</span>
                </button>
              ))}
              {duration > 0 && (
                <div className="playhead" style={{ left: playhead * 80 }} aria-hidden />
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