import {
  adjacentClipPairAt,
  DEFAULT_CROSS_DISSOLVE_FRAMES,
  findTransitionBetween,
  framesFromSecs,
  transitionDurationSecs,
} from "../../lib/transitions";
import {
  TRANSITION_CATALOG,
  transitionCatalogEntry,
  type TransitionType,
} from "../../lib/transitionCatalog";
import { transitionPreviewShowsApproximateBadge } from "../../lib/transitionPreview";
import type { TimelineClip, TimelineTrackItem, TimelineTransition } from "../../types";

export type InspectorTransitionsTabProps = {
  clips: TimelineTrackItem[];
  transitions: TimelineTransition[];
  selectedClip: TimelineClip | null;
  selectedTransition: TimelineTransition | null;
  sequenceFps: number;
  canEdit: boolean;
  onAddTransition: (leadingClipId: string, transitionType: TransitionType) => void;
  onSetTransitionType: (id: string, transitionType: TransitionType) => void;
  onUpdateTransition: (id: string, durationFrames: number) => void;
  onRemoveTransition: (id: string) => void;
};

export function InspectorTransitionsTab({
  clips,
  transitions,
  selectedClip,
  selectedTransition,
  sequenceFps,
  canEdit,
  onAddTransition,
  onSetTransitionType,
  onUpdateTransition,
  onRemoveTransition,
}: InspectorTransitionsTabProps) {
  const active = selectedTransition;
  const durSecs = active ? transitionDurationSecs(active, sequenceFps) : 0;
  const activeMeta = active ? transitionCatalogEntry(active.type) : null;

  const pairForAdd = selectedClip ? adjacentClipPairAt(clips, selectedClip.id) : null;
  const hasTransitionOnPair =
    pairForAdd &&
    Boolean(findTransitionBetween(transitions, pairForAdd.leading.id, pairForAdd.trailing.id));

  return (
    <div className="inspector-chrome inspector-chrome--transitions">
      <p className="inspector-chrome__meta">
        <strong>Transitions</strong>
      </p>
      <p className="muted small inspector-chrome__hint">
        A transition belongs to the <strong>cut</strong> between two adjacent V1 clips (outgoing
        tail + incoming head), not the per-clip filter stack on the Effects tab. Default{" "}
        {DEFAULT_CROSS_DISSOLVE_FRAMES} frames. Export uses FFmpeg xfade; the program
        monitor uses CSS overlap during the transition window (approximate for wipes and dips).
      </p>

      <div className="inspector-transitions__catalog">
        <p className="inspector-chrome__meta">
          <strong>Catalog</strong>
        </p>
        <ul className="inspector-transitions__catalog-list">
          {TRANSITION_CATALOG.map((entry) => (
            <li key={entry.type}>
              <button
                type="button"
                className={`btn btn--compact inspector-transitions__catalog-btn${
                  active?.type === entry.type ? " inspector-transitions__catalog-btn--active" : ""
                }`}
                disabled={
                  !canEdit || (!active && (!pairForAdd || Boolean(hasTransitionOnPair)))
                }
                title={entry.description}
                onClick={() => {
                  if (active) {
                    if (active.type !== entry.type) {
                      onSetTransitionType(active.id, entry.type);
                    }
                  } else if (pairForAdd && !hasTransitionOnPair) {
                    onAddTransition(pairForAdd.leading.id, entry.type);
                  }
                }}
              >
                {entry.label}
              </button>
            </li>
          ))}
        </ul>
        {canEdit && pairForAdd && !hasTransitionOnPair && !active ? (
          <p className="muted small">Click a type to add it after “{selectedClip?.label ?? "clip"}”.</p>
        ) : null}
      </div>

      {active && activeMeta ? (
        <div className="inspector-transitions__active">
          <p className="inspector-chrome__meta">
            <strong>{activeMeta.label}</strong>
          </p>
          <p className="muted small">{activeMeta.description}</p>
          {transitionPreviewShowsApproximateBadge(active.type) ? (
            <p className="inspector-transitions__preview-chip" role="status">
              Preview approximate
            </p>
          ) : null}
          <label className="inspector-field">
            <span>Type</span>
            <select
              disabled={!canEdit}
              value={active.type}
              onChange={(e) => {
                const next = e.target.value;
                if (next !== active.type) {
                  onSetTransitionType(active.id, next as TransitionType);
                }
              }}
            >
              {TRANSITION_CATALOG.map((entry) => (
                <option key={entry.type} value={entry.type}>
                  {entry.label}
                </option>
              ))}
            </select>
          </label>
          <label className="inspector-field">
            <span>Duration (frames)</span>
            <input
              type="number"
              min={1}
              step={1}
              disabled={!canEdit}
              value={active.durationFrames}
              onChange={(e) => {
                const frames = Number(e.target.value);
                if (Number.isFinite(frames)) onUpdateTransition(active.id, frames);
              }}
            />
          </label>
          <p className="muted small">
            {durSecs.toFixed(3)} s at {sequenceFps} fps
          </p>
          <label className="inspector-field">
            <span>Duration (seconds)</span>
            <input
              type="number"
              step={0.01}
              min={0.04}
              disabled={!canEdit}
              value={Number(durSecs.toFixed(3))}
              onChange={(e) => {
                const secs = Number(e.target.value);
                if (!Number.isFinite(secs) || secs <= 0) return;
                onUpdateTransition(active.id, framesFromSecs(secs, sequenceFps));
              }}
            />
          </label>
          <button
            type="button"
            className="btn danger"
            disabled={!canEdit}
            onClick={() => onRemoveTransition(active.id)}
          >
            Remove transition
          </button>
        </div>
      ) : (
        <p className="muted small">Select a transition block on the timeline to edit duration.</p>
      )}
    </div>
  );
}
