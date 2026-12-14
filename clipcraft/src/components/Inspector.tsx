import { formatTime } from "../lib/time";
import type { TimelineClip } from "../types";

type Props = {
  clip: TimelineClip | null;
  canEditClip?: boolean;
  slipToolActive?: boolean;
  sourceDurationSecs?: number;
  onChange: (patch: Partial<TimelineClip>) => void;
  onDelete: () => void;
  deleteButtonLabel?: string;
  onMove: (dir: -1 | 1) => void;
  onSplit: () => void;
  canSplit: boolean;
};

export function Inspector({
  clip,
  canEditClip = true,
  slipToolActive = false,
  sourceDurationSecs,
  onChange,
  onDelete,
  deleteButtonLabel = "Remove clip",
  onMove,
  onSplit,
  canSplit,
}: Props) {
  if (!clip || !canEditClip) {
    return (
      <aside className="inspector">
        <h2 className="panel-title">Clip</h2>
        <p className="muted">Select a clip on the timeline to trim or reorder it.</p>
      </aside>
    );
  }

  const sourceMax = Math.max(sourceDurationSecs ?? clip.trimOut, 0.1);
  const maxOut = Math.min(clip.trimOut, sourceMax);
  const minIn = clip.trimIn;

  return (
    <aside className="inspector">
      <h2 className="panel-title">{clip.label}</h2>
      {slipToolActive && (
        <p className="inspector-slip-live muted small" role="status">
          Slip edit — source in/out (drag clip on timeline)
        </p>
      )}
      <div className={`field${slipToolActive ? " field--slip-live" : ""}`}>
        <label>
          Trim in
          <input
            type="number"
            step={0.01}
            min={0}
            max={maxOut - 0.1}
            value={clip.trimIn.toFixed(2)}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              if (Number.isFinite(v) && v < clip.trimOut - 0.05) {
                onChange({ trimIn: Math.max(0, v) });
              }
            }}
          />
        </label>
        <span className="field-hint">{formatTime(clip.trimIn)}</span>
      </div>
      <div className={`field${slipToolActive ? " field--slip-live" : ""}`}>
        <label>
          Trim out
          <input
            type="number"
            step={0.01}
            min={clip.trimIn + 0.1}
            max={sourceMax}
            value={clip.trimOut.toFixed(2)}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              if (Number.isFinite(v) && v > clip.trimIn + 0.05) {
                onChange({ trimOut: Math.min(v, sourceMax) });
              }
            }}
          />
        </label>
        <span className="field-hint">{formatTime(clip.trimOut)}</span>
      </div>
      <div className="inspector-actions">
        <button type="button" className="btn" onClick={() => onMove(-1)}>
          Move earlier
        </button>
        <button type="button" className="btn" onClick={() => onMove(1)}>
          Move later
        </button>
        <button type="button" className="btn" disabled={!canSplit} onClick={onSplit}>
          Split at playhead
        </button>
        <button type="button" className="btn danger" onClick={onDelete}>
          {deleteButtonLabel}
        </button>
      </div>
      <p className="muted small">
        In/out values are in seconds from the start of the source file ({minIn.toFixed(1)}–
        {maxOut.toFixed(1)} s of {sourceMax.toFixed(1)} s source).
      </p>
    </aside>
  );
}