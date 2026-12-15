import {
  NEUTRAL_CLIP_COLOR,
  withClipVideoDefaults,
  type ClipColor,
} from "../../clip-schema";
import {
  COLOR_LOOK_PRESETS,
  colorForLookPreset,
  detectColorLookPreset,
  type ColorLookPresetId,
} from "../../lib/colorLookPresets";
import type { TimelineClip } from "../../types";

type Props = {
  clip: TimelineClip;
  disabled?: boolean;
  onChange: (patch: Partial<TimelineClip>) => void;
};

export function ClipColorSection({ clip, disabled = false, onChange }: Props) {
  const color = withClipVideoDefaults(clip).color;
  const lookPreset = detectColorLookPreset(color);

  const patchColor = (partial: Partial<ClipColor>) => {
    onChange({
      color: { ...withClipVideoDefaults(clip).color, ...partial },
    });
  };

  const resetColor = () => {
    onChange({ color: { ...NEUTRAL_CLIP_COLOR } });
  };

  return (
    <section className="inspector-section" aria-labelledby="inspector-color-heading">
      <div className="inspector-section__heading-row">
        <h3 id="inspector-color-heading" className="inspector-section__heading">
          Color
        </h3>
        <button
          type="button"
          className="btn btn--ghost inspector-section__reset"
          disabled={disabled}
          onClick={resetColor}
        >
          Reset
        </button>
      </div>
      <label className="stub-control">
        <span className="stub-control__label">Look (LUT)</span>
        <select
          className="stub-control__select"
          disabled={disabled}
          value={lookPreset}
          aria-describedby="inspector-lut-hint"
          onChange={(e) => {
            const id = e.target.value as ColorLookPresetId;
            if (id === "none" || id === "grayscale" || id === "cinematic") {
              onChange({ color: colorForLookPreset(id) });
            }
          }}
        >
          {COLOR_LOOK_PRESETS.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.label}
            </option>
          ))}
          <option value="custom-lut" disabled>
            Custom LUT file — post-MVP
          </option>
        </select>
      </label>
      <p id="inspector-lut-hint" className="muted small inspector-section__hint">
        Built-in looks set the color sliders below. Custom .cube LUT import is post-MVP; export uses
        the live slider values (preview is approximate).
      </p>
      <ColorSlider
        label="Exposure"
        value={color.exposure}
        min={-100}
        max={100}
        format={(v) => (v > 0 ? `+${v}` : `${v}`)}
        disabled={disabled}
        onChange={(exposure) => patchColor({ exposure })}
      />
      <ColorSlider
        label="Contrast"
        value={color.contrast}
        min={0}
        max={200}
        format={(v) => `${v}%`}
        disabled={disabled}
        onChange={(contrast) => patchColor({ contrast })}
      />
      <ColorSlider
        label="Saturation"
        value={color.saturation}
        min={0}
        max={200}
        format={(v) => `${v}%`}
        disabled={disabled}
        onChange={(saturation) => patchColor({ saturation })}
      />
      <ColorSlider
        label="Temperature"
        value={color.temperature}
        min={-100}
        max={100}
        format={(v) => (v === 0 ? "0" : v > 0 ? `+${v} warm` : `${v} cool`)}
        disabled={disabled}
        onChange={(temperature) => patchColor({ temperature })}
      />
    </section>
  );
}

function ColorSlider({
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
