import type { TimelineClip } from "../../types";
import { ClipColorSection } from "./ClipColorSection";
import { ClipTransformSection } from "./ClipTransformSection";
import { ClipVideoSection } from "./ClipVideoSection";

export function InspectorStubSections({
  clip,
  disabled = false,
  onChange,
}: {
  clip: TimelineClip;
  disabled?: boolean;
  onChange: (patch: Partial<TimelineClip>) => void;
}) {
  return (
    <>
      <ClipTransformSection clip={clip} disabled={disabled} onChange={onChange} />
      <ClipColorSection clip={clip} disabled={disabled} onChange={onChange} />
      <ClipVideoSection clip={clip} disabled={disabled} onChange={onChange} />
    </>
  );
}