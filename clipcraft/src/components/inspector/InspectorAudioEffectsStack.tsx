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
  audioCatalogEntryForKind,
  normalizeAudioEffectParams,
  type AudioEffectParamDef,
  type AudioEffectParams,
  type Pack0AudioEffectKind,
} from "../../lib/audioEffectCatalog";

type Props = {
  effects: A1AudioEffectStub[] | undefined;
  disabled?: boolean;
  onChange: (effects: A1AudioEffectStub[] | undefined) => void;
};

export function InspectorAudioEffectsStack({ effects: rawEffects, disabled = false, onChange }: Props) {
  const effects = useMemo(() => normalizeA1AudioEffects(rawEffects), [rawEffects]);
  const [addKind, setAddKind] = useState<Pack0AudioEffectKind>("highpass");

  const setEffects = (next: A1AudioEffectStub[]) => onChange(next.length ? next : undefined);

  const updateEffect = (id: string, patch: Partial<A1AudioEffectStub>) => {
    setEffects(effects.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  };

  const removeEffect = (id: string) => setEffects(effects.filter((e) => e.id !== id));

  const moveEffect = (id: string, direction: -1 | 1) => {
    const idx = effects.findIndex((e) => e.id === id);
    const target = idx + direction;
    if (idx < 0 || target < 0 || target >= effects.length) return;
    const next = [...effects];
    const [row] = next.splice(idx, 1);
    next.splice(target, 0, row);
    setEffects(next);
  };

  const addEffect = () => {
    if (effects.length >= A1_EFFECT_STACK_MAX) return;
    setEffects([...effects, createPack0AudioEffect(addKind)]);
  };

  return (
    <section className="inspector-section" aria-labelledby="inspector-audio-effects-stack-heading">
      <h3 id="inspector-audio-effects-stack-heading" className="inspector-section__heading">
        Audio effects
      </h3>
      <p className="muted small">
        {enabledA1AudioEffectCount(effects)} active. Gain and mute stay on the Edit tab.
      </p>
      {effects.length === 0 ? (
        <p className="muted small">No audio effects yet.</p>
      ) : (
        <ul className="effects-stack" role="list">
          {effects.map((effect, index) => (
            <li key={effect.id} className="effects-stack__row">
              <div className="effects-stack__row-head">
                <label className="effects-stack__enable">
                  <input
                    type="checkbox"
                    checked={effect.enabled !== false}
                    disabled={disabled}
                    onChange={(e) => updateEffect(effect.id, { enabled: e.target.checked })}
                  />
                  <span>{a1AudioEffectDisplayLabel(effect)}</span>
                </label>
                <div className="effects-stack__row-actions">
                  <button
                    type="button"
                    className="btn btn--ghost btn--xs"
                    disabled={disabled || index === 0}
                    onClick={() => moveEffect(effect.id, -1)}
                    aria-label="Move up"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--xs"
                    disabled={disabled || index >= effects.length - 1}
                    onClick={() => moveEffect(effect.id, 1)}
                    aria-label="Move down"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--xs"
                    disabled={disabled}
                    onClick={() => removeEffect(effect.id)}
                  >
                    Remove
                  </button>
                </div>
              </div>
              <AudioEffectParamsEditor
                effect={effect}
                disabled={disabled}
                onUpdate={(params) => updateEffect(effect.id, { params })}
              />
            </li>
          ))}
        </ul>
      )}
      <div className="effects-stack__add">
        <label className="stub-control">
          <span className="stub-control__label">Add audio effect</span>
          <select
            className="stub-control__select"
            value={addKind}
            disabled={disabled || effects.length >= A1_EFFECT_STACK_MAX}
            onChange={(e) => setAddKind(e.target.value as Pack0AudioEffectKind)}
          >
            {PACK0_AUDIO_EFFECT_CATALOG.map((entry) => (
              <option key={entry.kind} value={entry.kind}>
                {entry.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          disabled={disabled || effects.length >= A1_EFFECT_STACK_MAX}
          onClick={addEffect}
        >
          Add
        </button>
      </div>
    </section>
  );
}

function AudioEffectParamsEditor({
  effect,
  disabled,
  onUpdate,
}: {
  effect: A1AudioEffectStub;
  disabled: boolean;
  onUpdate: (params: AudioEffectParams) => void;
}) {
  const entry = audioCatalogEntryForKind(effect.kind);
  if (!entry?.params.length) return null;
  const params = normalizeAudioEffectParams(
    effect.kind as Pack0AudioEffectKind,
    effect.params,
  );

  const setParam = (def: AudioEffectParamDef, value: number) => {
    onUpdate({ ...params, [def.key]: value });
  };

  return (
    <div className="effects-stack__params">
      {entry.params.map((def) => (
        <label key={def.key} className="stub-control stub-control--inline">
          <span className="stub-control__label">{def.label}</span>
          <input
            type="number"
            className="stub-control__input"
            min={def.min}
            max={def.max}
            step={def.step}
            disabled={disabled || effect.enabled === false}
            value={params[def.key] ?? def.min}
            onChange={(e) => setParam(def, Number(e.target.value))}
          />
          {def.unit ? <span className="muted small">{def.unit}</span> : null}
        </label>
      ))}
    </div>
  );
}