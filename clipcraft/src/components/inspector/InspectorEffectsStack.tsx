import { useEffect, useMemo, useState } from "react";
import {
  createPack1Effect,
  effectDisplayLabel,
  enabledEffectCount,
  normalizeClipEffects,
} from "../../lib/clipEffects";
import {
  EFFECT_STACK_MAX,
  PACK1_EFFECT_CATALOG,
  catalogEntryForKind,
  normalizeEffectParams,
  type ClipEffectParams,
  type Pack1EffectKind,
} from "../../lib/effectCatalog";
import {
  catalogPreviewTier,
  clipEffectsPreviewFromEffects,
  previewTierLabel,
} from "../../lib/clipEffectsPreview";
import type { ClipEffectStub } from "../../clip-schema";
import type { TimelineClip } from "../../types";

type Props = {
  clip: TimelineClip;
  disabled?: boolean;
  onChange: (patch: Partial<TimelineClip>) => void;
  preferAddKind?: Pack1EffectKind;
};

export function InspectorEffectsStack({
  clip,
  disabled = false,
  onChange,
  preferAddKind,
}: Props) {
  const effects = useMemo(() => normalizeClipEffects(clip.effects), [clip.effects]);
  const exportOnlyHint = useMemo(() => {
    const meta = clipEffectsPreviewFromEffects(effects, { displayScale: 1 });
    return meta.hasExportOnlyEnabled;
  }, [effects]);
  const [addKind, setAddKind] = useState<Pack1EffectKind>("gblur");

  useEffect(() => {
    if (preferAddKind) setAddKind(preferAddKind);
  }, [preferAddKind]);

  const setEffects = (next: ClipEffectStub[]) => {
    onChange({ effects: next.length ? next : undefined });
  };

  const updateEffect = (id: string, patch: Partial<ClipEffectStub>) => {
    setEffects(
      effects.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    );
  };

  const removeEffect = (id: string) => {
    setEffects(effects.filter((e) => e.id !== id));
  };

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
    if (effects.length >= EFFECT_STACK_MAX) return;
    setEffects([...effects, createPack1Effect(addKind)]);
  };

  return (
    <section className="inspector-section" aria-labelledby="inspector-effects-stack-heading">
      <h3 id="inspector-effects-stack-heading" className="inspector-section__heading">
        Effects stack
      </h3>
      <p className="muted small">
        {enabledEffectCount(effects)} active on this clip · order is top-to-bottom (export runs after
        transform &amp; color, before any cut cross dissolve). Program preview is approximate; noise
        and posterize are
        export-only until a canvas preview path ships.
      </p>

      {effects.length === 0 ? (
        <p className="muted small">No effects yet. Add Gaussian blur, mosaic, crop, and more.</p>
      ) : (
        <ul className="effects-stack" role="list">
          {effects.map((effect, index) => (
            <EffectRow
              key={effect.id}
              effect={effect}
              index={index}
              total={effects.length}
              disabled={disabled}
              onMove={moveEffect}
              onRemove={removeEffect}
              onUpdate={updateEffect}
            />
          ))}
        </ul>
      )}

      <div className="effects-stack__add">
        <label className="stub-control">
          <span className="stub-control__label">Add effect</span>
          <select
            className="stub-control__select"
            value={addKind}
            disabled={disabled || effects.length >= EFFECT_STACK_MAX}
            onChange={(e) => setAddKind(e.target.value as Pack1EffectKind)}
          >
            {PACK1_EFFECT_CATALOG.map((entry) => (
              <option key={entry.kind} value={entry.kind}>
                {entry.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="btn btn--secondary btn--compact"
          disabled={disabled || effects.length >= EFFECT_STACK_MAX}
          onClick={addEffect}
        >
          Add
        </button>
      </div>
      {effects.length >= EFFECT_STACK_MAX ? (
        <p className="muted small">Maximum {EFFECT_STACK_MAX} effects per clip.</p>
      ) : null}
      {exportOnlyHint ? (
        <p className="muted small">
          Enabled noise or posterize rows do not preview on the program monitor (export still applies
          them).
        </p>
      ) : null}
    </section>
  );
}

function EffectRow({
  effect,
  index,
  total,
  disabled,
  onMove,
  onRemove,
  onUpdate,
}: {
  effect: ClipEffectStub;
  index: number;
  total: number;
  disabled: boolean;
  onMove: (id: string, direction: -1 | 1) => void;
  onRemove: (id: string) => void;
  onUpdate: (id: string, patch: Partial<ClipEffectStub>) => void;
}) {
  const entry = catalogEntryForKind(effect.kind);
  const unknown = !entry;
  const expanded = effect.enabled !== false;
  const label = effectDisplayLabel(effect);
  const tier = catalogPreviewTier(effect.kind);
  const params = normalizeEffectParams(effect.kind, effect.params);

  const setParam = (key: keyof ClipEffectParams, value: number) => {
    onUpdate(effect.id, {
      params: normalizeEffectParams(effect.kind, { ...params, [key]: value }),
    });
  };

  return (
    <li className="effects-stack__row" role="listitem">
      <div className="effects-stack__row-head">
        <label className="effects-stack__enable">
          <input
            type="checkbox"
            checked={effect.enabled !== false}
            disabled={disabled || unknown}
            onChange={(e) => onUpdate(effect.id, { enabled: e.target.checked })}
          />
          <span>{label}</span>
        </label>
        {unknown ? <span className="ui-stub-badge ui-stub-badge--inline">Unsupported</span> : null}
        {!unknown && tier !== "full" ? (
          <span
            className={`ui-stub-badge ui-stub-badge--inline${tier === "export-only" ? " ui-stub-badge--warn" : ""}`}
            title={previewTierLabel(tier)}
          >
            {previewTierLabel(tier)}
          </span>
        ) : null}
        <div className="effects-stack__row-actions">
          <button
            type="button"
            className="btn btn--ghost btn--icon"
            title="Move up"
            disabled={disabled || index === 0}
            aria-label={`Move ${label} up`}
            onClick={() => onMove(effect.id, -1)}
          >
            ↑
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--icon"
            title="Move down"
            disabled={disabled || index >= total - 1}
            aria-label={`Move ${label} down`}
            onClick={() => onMove(effect.id, 1)}
          >
            ↓
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--icon"
            title="Remove effect"
            disabled={disabled}
            aria-label={`Remove ${label}`}
            onClick={() => onRemove(effect.id)}
          >
            ×
          </button>
        </div>
      </div>
      {expanded && entry ? (
        <div className="effects-stack__params">
          {entry.params.map((def) => (
            <label key={def.key} className="stub-control">
              <span className="stub-control__label">
                {def.label}
                {def.unit ? ` (${def.unit})` : ""}
              </span>
              <input
                type="range"
                className="stub-control__slider"
                min={def.min}
                max={def.max}
                step={def.step}
                value={params[def.key] ?? def.min}
                disabled={disabled}
                onChange={(e) => setParam(def.key, parseFloat(e.target.value))}
              />
              <span className="stub-control__value">
                {params[def.key] ?? entry.defaults[def.key]}
              </span>
            </label>
          ))}
          <button
            type="button"
            className="btn btn--ghost btn--compact"
            disabled={disabled}
            onClick={() => onUpdate(effect.id, { params: { ...entry.defaults } })}
          >
            Reset
          </button>
        </div>
      ) : null}
    </li>
  );
}