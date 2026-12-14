import type { ReactNode } from "react";
import { ClipSpeedSection } from "./ClipSpeedSection";
import { InspectorEffectsStack } from "./InspectorEffectsStack";
import type { MediaAsset, SourceIoMarks, TimelineClip } from "../../types";

export function InspectorEffectsTab({
  clip,
  canEditClip,
  sourceAsset,
  sourceMarks,
  onChange,
}: {
  clip: TimelineClip | null;
  canEditClip: boolean;
  sourceAsset?: MediaAsset | null;
  sourceMarks?: SourceIoMarks;
  onChange: (patch: Partial<TimelineClip>) => void;
}) {
  if (!clip) {
    return (
      <Panel>
        <p className="inspector-stub-empty__title">No timeline clip selected</p>
        <p className="muted small">
          Select a clip on the timeline (program focus) to adjust speed and duration.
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
      <ClipSpeedSection
        clip={clip}
        sourceAsset={sourceAsset}
        sourceMarks={sourceMarks}
        onChange={onChange}
      />
      <InspectorEffectsStack clip={clip} onChange={onChange} />
      <p className="muted small inspector-chrome__hint">
        Program preview is approximate for filters; export uses FFmpeg on the clip graph.
      </p>
    </Panel>
  );
}

function Panel({ children }: { children: ReactNode }) {
  return <div className="inspector-stub-panel">{children}</div>;
}