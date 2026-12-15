/** @deprecated Use `components/layout/TimelineChrome` — kept for reference during shell migration. */
import { clipDuration } from "../lib/time";
import type { TimelineClip } from "../types";

type Props = {
  clips: TimelineClip[];
  selectedId: string | null;
  playhead: number;
  duration: number;
  onSelect: (id: string) => void;
  onScrub: (t: number) => void;
};

const TRACK_HEIGHT = 56;

export function Timeline({
  clips,
  selectedId,
  playhead,
  duration,
  onSelect,
  onScrub,
}: Props) {
  const width = Math.max(duration * 80, 400);

  let offset = 0;
  const blocks = clips.map((clip) => {
    const len = clipDuration(clip);
    const left = offset * 80;
    const w = Math.max(len * 80, 24);
    offset += len;
    return { clip, left, w, len };
  });

  return (
    <section className="timeline-panel">
      <h2 className="panel-title">Timeline</h2>
      <div
        className="timeline-scroll"
        onClick={(e) => {
          const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
          const x = e.clientX - rect.left + (e.currentTarget as HTMLElement).scrollLeft;
          onScrub(x / 80);
        }}
      >
        <div className="timeline-track" style={{ width, height: TRACK_HEIGHT + 24 }}>
          {blocks.map(({ clip, left, w }) => (
            <button
              key={clip.id}
              type="button"
              className={`clip-block ${selectedId === clip.id ? "selected" : ""}`}
              style={{ left, width: w }}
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
            <div
              className="playhead"
              style={{ left: playhead * 80 }}
              aria-hidden
            />
          )}
        </div>
      </div>
    </section>
  );
}