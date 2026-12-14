import { formatTime } from "../../lib/time";
import { effectiveAudioTrim, hasSplitAvTrim } from "../../lib/splitAvTrim";
import type { TimelineClip } from "../../types";

type Props = {
  clip: TimelineClip;
  sourceDurationSecs?: number;
  disabled?: boolean;
  hasLinkedAudio: boolean;
  onChange: (patch: Partial<TimelineClip>) => void;
};

export function InspectorSplitAvSection({
  clip,
  sourceDurationSecs,
  disabled = false,
  hasLinkedAudio,
  onChange,
}: Props) {
  if (!hasLinkedAudio) return null;

  const audio = effectiveAudioTrim(clip);
  const sourceMax = Math.max(sourceDurationSecs ?? audio.trimOut, 0.1);

  return (
    <section className="inspector-section" aria-labelledby="inspector-split-av-heading">
      <h3 id="inspector-split-av-heading" className="inspector-section__heading">
        Split A/V trim {hasSplitAvTrim(clip) ? "(L/J)" : ""}
      </h3>
      <p className="muted small">
        Audio in/out for linked A1 can differ from video for basic split edits.
      </p>
      <div className="field">
        <label>
          Audio in
          <input
            type="number"
            step={0.01}
            min={0}
            max={audio.trimOut - 0.1}
            disabled={disabled}
            value={audio.trimIn.toFixed(2)}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              if (Number.isFinite(v)) onChange({ audioTrimIn: v });
            }}
          />
        </label>
        <span className="field-hint">{formatTime(audio.trimIn)}</span>
      </div>
      <div className="field">
        <label>
          Audio out
          <input
            type="number"
            step={0.01}
            min={audio.trimIn + 0.1}
            max={sourceMax}
            disabled={disabled}
            value={audio.trimOut.toFixed(2)}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              if (Number.isFinite(v)) onChange({ audioTrimOut: v });
            }}
          />
        </label>
        <span className="field-hint">{formatTime(audio.trimOut)}</span>
      </div>
      {hasSplitAvTrim(clip) && (
        <button
          type="button"
          className="btn btn--compact"
          disabled={disabled}
          onClick={() => onChange({ audioTrimIn: undefined, audioTrimOut: undefined })}
        >
          Relink audio trim to video
        </button>
      )}
    </section>
  );
}