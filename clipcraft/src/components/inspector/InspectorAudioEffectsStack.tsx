import { useMemo, useState } from "react";
import type { A1AudioEffectStub } from "../../clip-schema";
import {
  a1AudioEffectDisplayLabel,
  createPack0AudioEffect,
  enabledA1AudioEffectCount,
  normalizeA1AudioEffects,
} from "../../lib/a1AudioEffects";
import {
  A1_EFFECT_STACK_MAX,
  PACK0_AUDIO_EFFECT_CATALOG,
  type Pack0AudioEffectKind,
} from "../../lib/audioEffectCatalog";

export function InspectorAudioEffectsStack({
  effects: raw,
  disabled,
  onChange,
}: {
  effects: A1AudioEffectStub[] | undefined;
  disabled?: boolean;
  onChange: (effects: A1AudioEffectStub[] | undefined) => void;
}) {
  const effects = useMemo(() => normalizeA1AudioEffects(raw), [raw]);
  const [addKind, setAddKind] = useState<Pack0AudioEffectKind>("placeholder");

  const setEffects = (next: A1AudioEffectStub[]) => onChange(next.length ? next : undefined);

  return (
    <section className="inspector-section">
      <h3 className="inspector-section__heading">Audio effects stack</h3>
      <p className="muted small">
        {enabledA1AudioEffectCount(effects)} active · gain and mute stay on the Edit tab.
      </p>
      <ul className="effects-stack">
        {effects.map((fx, index) => (
          <li key={fx.id} className="effects-stack__row">
            <label>
              <input
                type="checkbox"
                checked={fx.enabled !== false}
                disabled={disabled}
                onChange={(e) =>
                  setEffects(
                    effects.map((x) =>
                      x.id === fx.id ? { ...x, enabled: e.target.checked } : x,
                    ),
                  )
                }
              />
              {a1AudioEffectDisplayLabel(fx)}
            </label>
            <button
              type="button"
              disabled={disabled || index === 0}
              onClick={() => {
                const next = [...effects];
                const [row] = next.splice(index, 1);
                next.splice(index - 1, 0, row);
                setEffects(next);
              }}
            >
              ↑
            </button>
            <button
              type="button"
              disabled={disabled || index >= effects.length - 1}
              onClick={() => {
                const next = [...effects];
                const [row] = next.splice(index, 1);
                next.splice(index + 1, 0, row);
                setEffects(next);
              }}
            >
              ↓
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => setEffects(effects.filter((x) => x.id !== fx.id))}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <select
        value={addKind}
        disabled={disabled}
        onChange={(e) => setAddKind(e.target.value as Pack0AudioEffectKind)}
      >
        {PACK0_AUDIO_EFFECT_CATALOG.map((entry) => (
          <option key={entry.kind} value={entry.kind}>
            {entry.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={disabled || effects.length >= A1_EFFECT_STACK_MAX}
        onClick={() => setEffects([...effects, createPack0AudioEffect(addKind)])}
      >
        Add effect
      </button>
    </section>
  );
}