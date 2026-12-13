import { useState } from "react";
import { Inspector } from "../Inspector";
import type { MediaAsset, TimelineClip } from "../../types";

export type InspectorPanelProps = {
  clip: TimelineClip | null;
  previewAsset?: MediaAsset | null;
  canEditClip: boolean;
  sourceDurationSecs?: number;
  onChange: (patch: Partial<TimelineClip>) => void;
  onDelete: () => void;
  onMove: (dir: -1 | 1) => void;
  onSplit: () => void;
  canSplit: boolean;
};

type InspectorTab = "edit" | "effects" | "transitions";

export function InspectorPanel({
  clip,
  previewAsset = null,
  canEditClip,
  sourceDurationSecs,
  onChange,
  onDelete,
  onMove,
  onSplit,
  canSplit,
}: InspectorPanelProps) {
  const [tab, setTab] = useState<InspectorTab>("edit");

  return (
    <aside className="inspector-panel" aria-label="Inspector">
      <div className="tab-strip tab-strip--inspector" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "edit"}
          className={`tab-strip__tab ${tab === "edit" ? "tab-strip__tab--active" : ""}`}
          onClick={() => setTab("edit")}
        >
          Edit
        </button>
        <button
          type="button"
          role="tab"
          className="tab-strip__tab tab-strip__tab--disabled"
          disabled
          title="Coming soon"
        >
          Effects
        </button>
        <button
          type="button"
          role="tab"
          className="tab-strip__tab tab-strip__tab--disabled"
          disabled
          title="Coming soon"
        >
          Transitions
        </button>
      </div>
      <div className="inspector-panel__body">
        {tab === "edit" && (
          <>
            {canEditClip && clip && (
              <div className="inspector-chrome inspector-chrome--stub">
                <p className="inspector-chrome__meta">
                  <strong>{clip.label}</strong>
                </p>
                <InspectorStubSections />
              </div>
            )}

            {previewAsset && !canEditClip && (
              <div className="inspector-chrome inspector-chrome--preview">
                <p className="inspector-chrome__meta">
                  <strong>{previewAsset.name}</strong>
                </p>
                <p className="muted small inspector-chrome__hint">
                  Bin preview only — place on the timeline to trim, split, or edit this clip.
                </p>
              </div>
            )}
            <div className="inspector-panel__edit-core">
              <Inspector
                clip={clip}
                canEditClip={canEditClip}
                sourceDurationSecs={sourceDurationSecs}
                onChange={onChange}
                onDelete={onDelete}
                onMove={onMove}
                onSplit={onSplit}
                canSplit={canSplit}
              />
            </div>
          </>
        )}
      </div>
    </aside>
  );
}

function InspectorStubSections() {
  return (
    <>
      <section className="inspector-section">
        <h3 className="inspector-section__heading">Transform</h3>
        <StubSlider label="Scale" value="100%" />
        <div className="inspector-section__row">
          <StubField label="Position X" value="0" />
          <StubField label="Position Y" value="0" />
        </div>
        <StubSlider label="Rotation" value="0°" />
      </section>
      <section className="inspector-section">
        <h3 className="inspector-section__heading">Color</h3>
        <StubSelect label="Color Grade" value="None" />
        <StubSlider label="Brightness" value="100%" />
        <StubSlider label="Contrast" value="100%" />
        <StubSlider label="Saturation" value="100%" />
      </section>
      <section className="inspector-section">
        <h3 className="inspector-section__heading">Video</h3>
        <StubSelect label="Blend Mode" value="Normal" />
        <StubSlider label="Opacity" value="100%" />
      </section>
    </>
  );
}

function StubSlider({ label, value }: { label: string; value: string }) {
  return (
    <label className="stub-control">
      <span className="stub-control__label">{label}</span>
      <input type="range" className="stub-control__slider" disabled defaultValue={100} />
      <span className="stub-control__value">{value}</span>
    </label>
  );
}

function StubField({ label, value }: { label: string; value: string }) {
  return (
    <label className="stub-control stub-control--field">
      <span className="stub-control__label">{label}</span>
      <input type="text" className="stub-control__input" disabled defaultValue={value} />
    </label>
  );
}

function StubSelect({ label, value }: { label: string; value: string }) {
  return (
    <label className="stub-control">
      <span className="stub-control__label">{label}</span>
      <select className="stub-control__select" disabled defaultValue={value}>
        <option>{value}</option>
      </select>
    </label>
  );
}