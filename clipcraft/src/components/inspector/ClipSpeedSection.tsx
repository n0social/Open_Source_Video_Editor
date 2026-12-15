import {
  DEFAULT_SPEED_PERCENT,
  normalizeSpeedPercent,
  sourceSpanSecs,
  SPEED_PERCENT_MAX,
  SPEED_PERCENT_MIN,
  speedPercentForFitToFill,
  timelineDurationForClip,
} from "../../lib/clipSpeed";
import { sourceTrimFromMarks } from "../../lib/sourceTimelineEdit";
import type { MediaAsset, SourceIoMarks, TimelineClip } from "../../types";

type Props = {
  clip: TimelineClip;
  disabled?: boolean;
  sourceAsset?: MediaAsset | null;
  sourceMarks?: SourceIoMarks;
  onChange: (patch: Partial<TimelineClip>) => void;
};

export function ClipSpeedSection({
  clip,
  disabled = false,
  sourceAsset = null,
  sourceMarks,
  onChange,
}: Props) {
  const speed = normalizeSpeedPercent(clip.speedPercent);
  const maintainPitch = clip.maintainPitch !== false;
  const sourceSpan = sourceSpanSecs(clip);
  const timelineDur = timelineDurationForClip(clip);

  const markedSpan =
    sourceAsset && sourceMarks
      ? (() => {
          const { trimIn, trimOut } = sourceTrimFromMarks(sourceMarks, sourceAsset.duration);
          return sourceSpanSecs({ trimIn, trimOut });
        })()
      : null;

  const canFitToFill =
    markedSpan != null &&
    markedSpan > 0.05 &&
    timelineDur > 0.05 &&
    sourceAsset?.id === clip.assetId;

  const applyFitToFill = () => {
    if (!sourceAsset || !sourceMarks || !canFitToFill || markedSpan == null) return;
    const nextSpeed = speedPercentForFitToFill(markedSpan, timelineDur);
    if (nextSpeed == null) return;
    const { trimIn, trimOut } = sourceTrimFromMarks(sourceMarks, sourceAsset.duration);
    onChange({ trimIn, trimOut, speedPercent: nextSpeed });
  };

  return (
    <section className="inspector-section" aria-labelledby="inspector-speed-heading">
      <h3 id="inspector-speed-heading" className="inspector-section__heading">
        Speed &amp; duration
      </h3>
      <p className="muted small">
        Source {sourceSpan.toFixed(2)} s → timeline {timelineDur.toFixed(2)} s
      </p>
      <label className="stub-control">
        <span className="stub-control__label">Speed</span>
        <input
          type="range"
          className="stub-control__slider"
          min={SPEED_PERCENT_MIN}
          max={SPEED_PERCENT_MAX}
          step={1}
          value={speed}
          disabled={disabled}
          onChange={(e) =>
            onChange({ speedPercent: normalizeSpeedPercent(parseFloat(e.target.value)) })
          }
        />
        <span className="stub-control__value">{speed}%</span>
      </label>
      <label className="stub-control stub-control--checkbox">
        <input
          type="checkbox"
          checked={maintainPitch}
          disabled={disabled}
          onChange={(e) => onChange({ maintainPitch: e.target.checked })}
        />
        <span className="stub-control__label">Maintain pitch on export</span>
      </label>
      <p className="muted small">
        Changing speed retimes the clip on the timeline. Audio pitch follows the toggle (FFmpeg{" "}
        <code>atempo</code> when enabled).
      </p>
      <button
        type="button"
        className="btn btn--compact"
        disabled={disabled || !canFitToFill}
        title="Set trim from source marks and speed so marked media fills this clip duration"
        onClick={applyFitToFill}
      >
        Fit marked source to clip
      </button>
      {markedSpan != null && sourceAsset?.id !== clip.assetId ? (
        <p className="muted small">Select the same asset in the source monitor to use fit-to-fill.</p>
      ) : null}
      {speed !== DEFAULT_SPEED_PERCENT ? (
        <button
          type="button"
          className="btn btn--ghost btn--compact"
          disabled={disabled}
          onClick={() => onChange({ speedPercent: DEFAULT_SPEED_PERCENT })}
        >
          Reset speed ({DEFAULT_SPEED_PERCENT}%)
        </button>
      ) : null}
    </section>
  );
}