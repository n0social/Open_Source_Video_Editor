import {
  NEUTRAL_CLIP_TRANSFORM,
  withClipVideoDefaults,
  type ClipTransform,
} from "../../clip-schema";
import {
  pipPresetById,
  pipPresetTransform,
  PIP_PRESETS,
  type PipPresetId,
} from "../../lib/pipPresets";
import type { TimelineClip } from "../../types";

type Props = {
  clip: TimelineClip;
  disabled?: boolean;
  /** When true, show PiP corner preset chips (V2 / compositing). */
  showPipPresets?: boolean;
  sequenceWidth?: number;
  sequenceHeight?: number;
  onChange: (patch: Partial<TimelineClip>) => void;
};

export function ClipTransformSection({
  clip,
  disabled = false,
  showPipPresets = false,
  sequenceWidth = 1920,
  sequenceHeight = 1080,
  onChange,
}: Props) {
  const transform = withClipVideoDefaults(clip).transform;

  const patchTransform = (partial: Partial<ClipTransform>) => {
    onChange({
      transform: { ...withClipVideoDefaults(clip).transform, ...partial },
    });
  };

  const resetTransform = () => {
    onChange({ transform: { ...NEUTRAL_CLIP_TRANSFORM } });
  };

  const applyPipPreset = (id: PipPresetId) => {
    const preset = pipPresetById(id);
    if (!preset) return;
    const next = pipPresetTransform(preset, sequenceWidth, sequenceHeight);
    onChange({ transform: next });
  };

  return (
    <section className="inspector-section" aria-labelledby="inspector-transform-heading">
      <div className="inspector-section__heading-row">
        <h3 id="inspector-transform-heading" className="inspector-section__heading">
          Transform
        </h3>
        <button
          type="button"
          className="btn btn--ghost inspector-section__reset"
          disabled={disabled}
          onClick={resetTransform}
        >
          Reset
        </button>
      </div>
      {showPipPresets ? (
        <div className="pip-preset-grid" role="group" aria-label="Picture in picture presets">
          <span className="stub-control__label">PiP preset</span>
          <div className="pip-preset-grid__buttons">
            {PIP_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn btn--ghost pip-preset-grid__btn"
                disabled={disabled}
                title={`${preset.label} — scale and corner position`}
                onClick={() => applyPipPreset(preset.id)}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <TransformSlider
        label="Scale"
        value={transform.scalePercent}
        min={10}
        max={200}
        format={(v) => `${v}%`}
        disabled={disabled}
        onChange={(scalePercent) => patchTransform({ scalePercent })}
      />
      <MotionField
        label="Position X"
        value={transform.positionX}
        disabled={disabled}
        onChange={(positionX) => patchTransform({ positionX })}
      />
      <MotionField
        label="Position Y"
        value={transform.positionY}
        disabled={disabled}
        onChange={(positionY) => patchTransform({ positionY })}
      />
      <TransformSlider
        label="Rotation"
        value={transform.rotationDeg}
        min={-180}
        max={180}
        format={(v) => `${v}°`}
        disabled={disabled}
        onChange={(rotationDeg) => patchTransform({ rotationDeg })}
      />
      <div className="pip-preset-grid__buttons" role="group" aria-label="Rotate for export">
        <button
          type="button"
          className="btn btn--ghost pip-preset-grid__btn"
          disabled={disabled}
          onClick={() => patchTransform({ rotationDeg: 90 })}
        >
          90°
        </button>
        <button
          type="button"
          className="btn btn--ghost pip-preset-grid__btn"
          disabled={disabled}
          onClick={() => patchTransform({ rotationDeg: 180 })}
        >
          180°
        </button>
      </div>
    </section>
  );
}

function TransformSlider({
  label,
  value,
  min,
  max,
  format,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  format: (v: number) => string;
  disabled: boolean;
  onChange: (v: number) => void;
}) {
  return (
    <label className="stub-control">
      <span className="stub-control__label">{label}</span>
      <input
        type="range"
        className="stub-control__slider"
        min={min}
        max={max}
        step={1}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
      <span className="stub-control__value">{format(value)}</span>
    </label>
  );
}

function MotionField({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  disabled: boolean;
  onChange: (v: number) => void;
}) {
  return (
    <label className="stub-control">
      <span className="stub-control__label">{label}</span>
      <input
        type="number"
        className="stub-control__number"
        value={value}
        step={1}
        disabled={disabled}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
      />
      <span className="stub-control__value">px</span>
    </label>
  );
}