import {
  NEUTRAL_CLIP_VIDEO,
  withClipVideoDefaults,
  type ClipBlendMode,
  type ClipVideo,
} from "../../clip-schema";
import type { TimelineClip } from "../../types";

const BLEND_OPTIONS: { value: ClipBlendMode; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "multiply", label: "Multiply" },
  { value: "screen", label: "Screen" },
  { value: "overlay", label: "Overlay" },
];

type Props = {
  clip: TimelineClip;
  disabled?: boolean;
  onChange: (patch: Partial<TimelineClip>) => void;
};

export function ClipVideoSection({ clip, disabled = false, onChange }: Props) {
  const video = withClipVideoDefaults(clip).video;

  const patchVideo = (partial: Partial<ClipVideo>) => {
    onChange({
      video: { ...withClipVideoDefaults(clip).video, ...partial },
    });
  };

  const resetVideo = () => {
    onChange({ video: { ...NEUTRAL_CLIP_VIDEO } });
  };

  const blendNeedsV2 = video.blendMode !== "normal";

  return (
    <section className="inspector-section" aria-labelledby="inspector-video-heading">
      <div className="inspector-section__heading-row">
        <h3 id="inspector-video-heading" className="inspector-section__heading">
          Video
        </h3>
        <button
          type="button"
          className="btn btn--ghost inspector-section__reset"
          disabled={disabled}
          onClick={resetVideo}
        >
          Reset
        </button>
      </div>
      <p className="muted small inspector-section__hint">
        Opacity previews in the program monitor. On V2+ layers, export uses the selected blend mode;
        program preview may differ from export for Multiply, Screen, and Overlay.
      </p>
      <label className="stub-control">
        <span className="stub-control__label">Blend mode</span>
        <select
          className="stub-control__select"
          value={video.blendMode}
          disabled={disabled}
          onChange={(e) => patchVideo({ blendMode: e.target.value as ClipBlendMode })}
        >
          {BLEND_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </label>
      {blendNeedsV2 ? (
        <p className="muted small inspector-section__hint" role="status">
          Preview may show Normal stacking; export applies {video.blendMode} on the V2 composite.
        </p>
      ) : null}
      <label className="stub-control">
        <span className="stub-control__label">Opacity</span>
        <input
          type="range"
          className="stub-control__slider"
          min={0}
          max={100}
          step={1}
          value={video.opacityPercent}
          disabled={disabled}
          onChange={(e) => patchVideo({ opacityPercent: parseFloat(e.target.value) })}
        />
        <span className="stub-control__value">{video.opacityPercent}%</span>
      </label>
    </section>
  );
}