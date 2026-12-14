import {
  DEFAULT_AUDIO_GAIN_DB,
  MAX_AUDIO_GAIN_DB,
  MIN_AUDIO_GAIN_DB,
  normalizeGainDb,
  type ClipAudioMix,
} from "../../lib/audioLevels";

type Props = {
  mix: ClipAudioMix;
  disabled?: boolean;
  onChange: (patch: Partial<ClipAudioMix>) => void;
};

export function InspectorAudioSection({ mix, disabled = false, onChange }: Props) {
  const gainDb = normalizeGainDb(mix.audioGainDb);
  const muted = mix.audioMuted ?? false;

  return (
    <section className="inspector-section" aria-labelledby="inspector-audio-heading">
      <h3 id="inspector-audio-heading" className="inspector-section__heading">
        Audio
      </h3>
      <div className="field">
        <label htmlFor="inspector-audio-gain">
          Gain
          <input
            id="inspector-audio-gain"
            type="range"
            min={MIN_AUDIO_GAIN_DB}
            max={MAX_AUDIO_GAIN_DB}
            step={0.5}
            disabled={disabled || muted}
            value={gainDb}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              if (Number.isFinite(v)) onChange({ audioGainDb: v });
            }}
          />
        </label>
        <span className="field-hint">
          {gainDb > DEFAULT_AUDIO_GAIN_DB + 0.01 ? "+" : ""}
          {gainDb.toFixed(1)} dB
        </span>
      </div>
      <label className="inspector-check">
        <input
          type="checkbox"
          checked={muted}
          disabled={disabled}
          onChange={(e) => onChange({ audioMuted: e.target.checked })}
        />
        Mute clip audio
      </label>
    </section>
  );
}