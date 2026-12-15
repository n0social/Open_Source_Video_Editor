import type { ReactNode } from "react";
import { ClipSpeedSection } from "./ClipSpeedSection";
import { InspectorEffectsStack } from "./InspectorEffectsStack";
import type { Pack1EffectKind } from "../../lib/effectCatalog";
import type { MediaAsset, SourceIoMarks, TimelineClip } from "../../types";

export function InspectorEffectsTab({
  clip,
  canEditClip,
  sourceAsset,
  sourceMarks,
  onChange,
  preferAddKind,
}: {
  clip: TimelineClip | null;
  canEditClip: boolean;
  sourceAsset?: MediaAsset | null;
  sourceMarks?: SourceIoMarks;
  onChange: (patch: Partial<TimelineClip>) => void;
  preferAddKind?: Pack1EffectKind;
}) {
  if (!clip) {
    return (
      <Panel>
        <p className="inspector-stub-empty__title">No timeline clip selected</p>
        <p className="muted small">
          Select a timeline clip (program focus) to edit speed and per-clip filters. Cut crossfades
          live on the <strong>Transitions</strong> tab, not here.
        </p>
      </Panel>
    );
  }

  if (!canEditClip) {
    return (
      <Panel>
        <p className="inspector-stub-empty__title">Timeline clip only</p>
        <p className="muted small">
          Focus the <strong>program</strong> monitor with a timeline clip selected to edit speed.
        </p>
      </Panel>
    );
  }

  return (
    <Panel>
      <p className="inspector-chrome__meta">
        <strong>{clip.label}</strong>
      </p>
      <p className="muted small inspector-chrome__hint">
        Effects apply to this clip only, for its full timeline duration (including overlap when a
        cross dissolve is on its head or tail).
      </p>
      <ClipSpeedSection
        clip={clip}
        sourceAsset={sourceAsset}
        sourceMarks={sourceMarks}
        onChange={onChange}
      />
      <InspectorEffectsStack clip={clip} onChange={onChange} preferAddKind={preferAddKind} />
      <p className="muted small inspector-chrome__hint">
        Program preview is approximate for filters; export uses FFmpeg on the clip graph.
      </p>
    </Panel>
  );
}

function Panel({ children }: { children: ReactNode }) {
  return <div className="inspector-stub-panel">{children}</div>;
}