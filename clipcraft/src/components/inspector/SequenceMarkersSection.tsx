import { formatTime } from "../../lib/time";
import { effectiveExportRange } from "../../lib/sequenceMarkers";
import type { MarkerColorId, SequenceExportRange, SequenceMarker } from "../../types";
import { MARKER_COLOR_HEX } from "../../types";

const COLOR_OPTIONS: MarkerColorId[] = ["green", "red", "blue", "yellow", "purple", "cyan"];

export type SequenceMarkersSectionProps = {
  markers: SequenceMarker[];
  selectedMarkerId: string | null;
  exportRange: SequenceExportRange;
  sequenceDuration: number;
  sequenceFps: number;
  onSelectMarker: (id: string) => void;
  onGoToMarker: (id: string) => void;
  onUpdateMarker: (id: string, patch: Partial<Pick<SequenceMarker, "name" | "color">>) => void;
  onDeleteMarker: (id: string) => void;
  onAddMarker: () => void;
  onClearExportRange: () => void;
};

export function SequenceMarkersSection({
  markers,
  selectedMarkerId,
  exportRange,
  sequenceDuration,
  onSelectMarker,
  onGoToMarker,
  onUpdateMarker,
  onDeleteMarker,
  onAddMarker,
  onClearExportRange,
}: SequenceMarkersSectionProps) {
  const sorted = [...markers].sort((a, b) => a.time - b.time);
  const range = effectiveExportRange(exportRange, sequenceDuration);

  return (
    <section className="inspector-section" aria-labelledby="seq-markers-heading">
      <h3 id="seq-markers-heading" className="inspector-section__title">
        Sequence markers
      </h3>
      <p className="muted small">
        Export range:{" "}
        {range ? (
          <>
            {formatTime(range.start)} – {formatTime(range.end)} (
            {(range.end - range.start).toFixed(1)}s)
          </>
        ) : (
          <>full sequence ({formatTime(sequenceDuration)})</>
        )}
      </p>
      {(exportRange.exportIn != null || exportRange.exportOut != null) && (
        <button type="button" className="btn btn--compact" onClick={onClearExportRange}>
          Clear in/out
        </button>
      )}
      <button type="button" className="btn btn--compact" onClick={onAddMarker}>
        Add marker at playhead (M)
      </button>
      {sorted.length === 0 ? (
        <p className="muted small">No markers yet.</p>
      ) : (
        <ul className="marker-list">
          {sorted.map((m) => {
            const selected = m.id === selectedMarkerId;
            return (
              <li key={m.id} className={`marker-list__row ${selected ? "marker-list__row--selected" : ""}`}>
                <button
                  type="button"
                  className="marker-list__jump"
                  title="Jump to marker"
                  onClick={() => {
                    onSelectMarker(m.id);
                    onGoToMarker(m.id);
                  }}
                >
                  <span
                    className="marker-list__swatch"
                    style={{ background: MARKER_COLOR_HEX[m.color] }}
                    aria-hidden
                  />
                  <span className="marker-list__time">{formatTime(m.time)}</span>
                </button>
                <input
                  className="marker-list__name"
                  value={m.name}
                  onChange={(e) => onUpdateMarker(m.id, { name: e.target.value })}
                  onFocus={() => onSelectMarker(m.id)}
                  aria-label={`Marker name at ${formatTime(m.time)}`}
                />
                <select
                  className="marker-list__color"
                  value={m.color}
                  onChange={(e) =>
                    onUpdateMarker(m.id, { color: e.target.value as MarkerColorId })
                  }
                  aria-label="Marker color"
                >
                  {COLOR_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn--compact marker-list__delete"
                  onClick={() => onDeleteMarker(m.id)}
                  aria-label={`Delete marker ${m.name}`}
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}