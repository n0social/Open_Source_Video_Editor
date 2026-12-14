import { withClipVideoDefaults } from "../../clip-schema";
import type { TimelineClip } from "../../types";
import { ClipColorSection } from "./ClipColorSection";
import { StubField, StubPlannedHint, StubSelect, StubSlider } from "./stubControls";

const TRANSFORM_BUILD = "B-1.13-06";
const VIDEO_BUILD = "B-1.13-08";

export function InspectorStubSections({
  clip,
  onChange,
}: {
  clip: TimelineClip;
  onChange: (patch: Partial<TimelineClip>) => void;
}) {
  const { transform } = withClipVideoDefaults(clip);

  return (
    <>
      <section className="inspector-section" aria-labelledby="inspector-transform-heading">
        <h3 id="inspector-transform-heading" className="inspector-section__heading">
          Transform
        </h3>
        <StubPlannedHint buildId={TRANSFORM_BUILD}>
          Planned {TRANSFORM_BUILD} (V1.13) — neutral schema defaults; export wiring follows in a
          later train.
        </StubPlannedHint>
        <StubSlider
          label="Scale"
          value={`${transform.scalePercent}%`}
          sliderValue={transform.scalePercent}
          min={0}
          max={200}
          plannedBuildId={TRANSFORM_BUILD}
        />
        <div className="inspector-section__row">
          <StubField
            label="Position X"
            value={`${transform.positionX}`}
            plannedBuildId={TRANSFORM_BUILD}
          />
          <StubField
            label="Position Y"
            value={`${transform.positionY}`}
            plannedBuildId={TRANSFORM_BUILD}
          />
        </div>
        <StubSlider
          label="Rotation"
          value={`${transform.rotationDeg}°`}
          sliderValue={transform.rotationDeg}
          min={-180}
          max={180}
          plannedBuildId={TRANSFORM_BUILD}
        />
      </section>
      <ClipColorSection clip={clip} onChange={onChange} />
      <section className="inspector-section" aria-labelledby="inspector-video-heading">
        <h3 id="inspector-video-heading" className="inspector-section__heading">
          Video
        </h3>
        <StubPlannedHint buildId={VIDEO_BUILD}>
          Opacity and blend mode preview only until {VIDEO_BUILD} lands on the export graph.
        </StubPlannedHint>
        <StubSelect label="Blend mode" value="Normal" plannedBuildId={VIDEO_BUILD} />
        <StubSlider
          label="Opacity"
          value="100%"
          sliderValue={100}
          plannedBuildId={VIDEO_BUILD}
        />
      </section>
    </>
  );
}