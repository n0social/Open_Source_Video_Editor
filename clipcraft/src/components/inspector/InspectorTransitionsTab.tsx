import {
  adjacentClipPairAt,
  DEFAULT_CROSS_DISSOLVE_FRAMES,
  findTransitionBetween,
  framesFromSecs,
  transitionDurationSecs,
} from "../../lib/transitions";
import type { TimelineClip, TimelineTrackItem, TimelineTransition } from "../../types";

export type InspectorTransitionsTabProps = {
  clips: TimelineTrackItem[];
  transitions: TimelineTransition[];
  selectedClip: TimelineClip | null;
  selectedTransition: TimelineTransition | null;
  sequenceFps: number;
  canEdit: boolean;
  onAddCrossDissolve: (leadingClipId: string) => void;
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
  onAddCrossDissolve,
  onUpdateTransition,
  onRemoveTransition,
}: InspectorTransitionsTabProps) {
  const active = selectedTransition;
  const durSecs = active ? transitionDurationSecs(active, sequenceFps) : 0;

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
        {DEFAULT_CROSS_DISSOLVE_FRAMES} frames. Audio crossfade is applied on export.
      </p>

      {active ? (
        <div className="inspector-transitions__active">
          <p className="inspector-chrome__meta">
            <strong>Cross dissolve</strong>
          </p>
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
            Remove crossfade
          </button>
        </div>
      ) : (
        <p className="muted small">Select a fade block on the timeline, or add one below.</p>
      )}

      {canEdit && pairForAdd ? (
        <button
          type="button"
          className="btn btn--compact"
          disabled={Boolean(hasTransitionOnPair)}
          onClick={() => onAddCrossDissolve(pairForAdd.leading.id)}
        >
          Add crossfade after “{selectedClip?.label ?? "clip"}”
        </button>
      ) : (
        <p className="muted small">
          {canEdit
            ? "Select a timeline clip with an adjacent next clip (no gap) to add a crossfade."
            : "Program monitor — select a timeline clip or transition to edit."}
        </p>
      )}
    </div>
  );
}