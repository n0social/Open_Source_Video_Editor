import type { TextClipAlignment, TextTimelineClip, TitleClipStyle } from "../../types";

const ALIGNMENTS: { value: TextClipAlignment; label: string }[] = [
  { value: "left", label: "Left" },
  { value: "center", label: "Center" },
  { value: "right", label: "Right" },
];

export function TitleClipSection({
  clip,
  canEdit,
  onChange,
}: {
  clip: TextTimelineClip;
  canEdit: boolean;
  onChange: (patch: Partial<TitleClipStyle> & { trimOut?: number }) => void;
}) {
  const { style } = clip;
  const duration = clip.trimOut - clip.trimIn;

  return (
    <section className="inspector-section" aria-label="Title">
      <h3 className="inspector-section__title">Title</h3>
      <label className="inspector-field">
        <span>Text</span>
        <textarea
          className="inspector-input"
          rows={3}
          disabled={!canEdit}
          value={style.text}
          onChange={(e) => onChange({ text: e.target.value })}
        />
      </label>
      <label className="inspector-field">
        <span>Duration (s)</span>
        <input
          type="number"
          className="inspector-input"
          min={0.5}
          step={0.1}
          disabled={!canEdit}
          value={duration.toFixed(1)}
          onChange={(e) => {
            const next = Math.max(0.5, Number(e.target.value));
            if (Number.isFinite(next)) onChange({ trimOut: clip.trimIn + next });
          }}
        />
      </label>
      <label className="inspector-field">
        <span>Font size</span>
        <input
          type="number"
          className="inspector-input"
          min={12}
          max={240}
          disabled={!canEdit}
          value={style.fontSize}
          onChange={(e) => onChange({ fontSize: Number(e.target.value) || 72 })}
        />
      </label>
      <label className="inspector-field">
        <span>Color</span>
        <input
          type="color"
          className="inspector-input inspector-input--color"
          disabled={!canEdit}
          value={style.color.startsWith("#") ? style.color : "#ffffff"}
          onChange={(e) => onChange({ color: e.target.value })}
        />
      </label>
      <fieldset className="inspector-field">
        <legend>Alignment</legend>
        <div className="inspector-button-row">
          {ALIGNMENTS.map((a) => (
            <button
              key={a.value}
              type="button"
              className={`btn btn--compact ${style.alignment === a.value ? "btn--primary" : ""}`}
              disabled={!canEdit}
              onClick={() => onChange({ alignment: a.value })}
            >
              {a.label}
            </button>
          ))}
        </div>
      </fieldset>
    </section>
  );
}