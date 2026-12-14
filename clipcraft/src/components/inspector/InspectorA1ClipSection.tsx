import { formatTime } from "../../lib/time";
import type { A1TimelineClip } from "../../types";

type Props = {
  clip: A1TimelineClip;
  canEdit: boolean;
  sourceDurationSecs?: number;
  onChange: (patch: Partial<A1TimelineClip>) => void;
  onDelete: () => void;
};

export function InspectorA1ClipSection({
  clip,
  canEdit,
  sourceDurationSecs,
  onChange,
  onDelete,
}: Props) {
  const sourceMax = Math.max(sourceDurationSecs ?? clip.trimOut, 0.1);
  const maxOut = Math.min(clip.trimOut, sourceMax);

  return (
    <div className="inspector-chrome inspector-chrome--a1">
      <p className="inspector-chrome__meta">
        <strong>{clip.label}</strong>
        <span className="muted small">
          {clip.linkState === "detached" ? " — detached audio" : " — A1 audio"}
        </span>
      </p>
      <div className="field">
        <label>
          Trim in
          <input
            type="number"
            step={0.01}
            min={0}
            max={maxOut - 0.1}
            disabled={!canEdit}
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
      <div className="field">
        <label>
          Trim out
          <input
            type="number"
            step={0.01}
            min={clip.trimIn + 0.1}
            max={sourceMax}
            disabled={!canEdit}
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
      <button type="button" className="btn danger" disabled={!canEdit} onClick={onDelete}>
        Remove A1 clip
      </button>
    </div>
  );
}