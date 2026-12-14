import type { TimelineClip } from "../../types";
import { ClipColorSection } from "./ClipColorSection";
import { ClipTransformSection } from "./ClipTransformSection";
import { ClipVideoSection } from "./ClipVideoSection";

export function InspectorStubSections({
  clip,
  disabled = false,
  showPipPresets = false,
  sequenceWidth,
  sequenceHeight,
  onChange,
}: {
  clip: TimelineClip;
  disabled?: boolean;
  showPipPresets?: boolean;
  sequenceWidth?: number;
  sequenceHeight?: number;
  onChange: (patch: Partial<TimelineClip>) => void;
}) {
  return (
    <>
      <ClipTransformSection
        clip={clip}
        disabled={disabled}
        showPipPresets={showPipPresets}
        sequenceWidth={sequenceWidth}
        sequenceHeight={sequenceHeight}
        onChange={onChange}
      />
      <ClipColorSection clip={clip} disabled={disabled} onChange={onChange} />
      <ClipVideoSection clip={clip} disabled={disabled} onChange={onChange} />
    </>
  );
}