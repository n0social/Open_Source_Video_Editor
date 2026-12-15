import { useState } from "react";
import { Inspector } from "../Inspector";
import { InspectorAudioEffectsTab } from "../inspector/InspectorAudioEffectsTab";
import { InspectorEffectsTab } from "../inspector/InspectorEffectsTab";
import { InspectorTransitionsTab } from "../inspector/InspectorTransitionsTab";
import { InspectorA1ClipSection } from "../inspector/InspectorA1ClipSection";
import { InspectorAudioSection } from "../inspector/InspectorAudioSection";
import { InspectorSplitAvSection } from "../inspector/InspectorSplitAvSection";
import { InspectorStubSections } from "../inspector/InspectorStubSections";
import { SequenceMarkersSection } from "../inspector/SequenceMarkersSection";
import type { ClipAudioMix } from "../../lib/audioLevels";
import { TitleClipSection } from "../inspector/TitleClipSection";
export type InspectorTab = "edit" | "effects" | "audioEffects" | "transitions";

import type {
  A1TimelineClip,
  MediaAsset,
  SourceIoMarks,
  TextTimelineClip,
  TimelineClip,
  TimelineGap,
  TimelineTrackItem,
  TimelineTransition,
  SequenceExportRange,
  SequenceMarker,
} from "../../types";

export type InspectorPanelProps = {
  clips: TimelineTrackItem[];
  transitions: TimelineTransition[];
  selectedTransition: TimelineTransition | null;
  sequenceFps: number;
  canEditTransitions: boolean;
  onAddTransition: (
    leadingClipId: string,
    transitionType: import("../../lib/transitionCatalog").TransitionType,
  ) => void;
  onSetTransitionType: (
    id: string,
    transitionType: import("../../lib/transitionCatalog").TransitionType,
  ) => void;
  onUpdateTransition: (id: string, durationFrames: number) => void;
  onRemoveTransition: (id: string) => void;
  clip: TimelineClip | null;
  textClip?: TextTimelineClip | null;
  onTextChange?: (
    patch: Partial<import("../../types").TitleClipStyle> & { trimOut?: number },
  ) => void;
  previewAsset?: MediaAsset | null;
  sourceMarks?: SourceIoMarks;
  canEditClip: boolean;
  sourceDurationSecs?: number;
  onChange: (patch: Partial<TimelineClip>) => void;
  onDelete: () => void;
  deleteButtonLabel?: string;
  selectedGap?: TimelineGap | null;
  onCloseAllGaps?: () => void;
  onMove: (dir: -1 | 1) => void;
  onSplit: () => void;
  canSplit: boolean;
  canDetachAudio?: boolean;
  onDetachAudio?: () => void;
  audioMix?: ClipAudioMix | null;
  canEditAudio?: boolean;
  onAudioChange?: (patch: Partial<ClipAudioMix>) => void;
  hasLinkedAudio?: boolean;
  slipToolActive?: boolean;
  sequenceWidth?: number;
  sequenceHeight?: number;
  clipOnV2Track?: boolean;
  a1Clip?: A1TimelineClip | null;
  canEditA1Clip?: boolean;
  a1SourceDurationSecs?: number;
  onA1Change?: (patch: Partial<A1TimelineClip>) => void;
  onA1Delete?: () => void;
  markers?: SequenceMarker[];
  selectedMarkerId?: string | null;
  exportRange?: SequenceExportRange;
  sequenceDuration?: number;
  onSelectMarker?: (id: string) => void;
  onGoToMarker?: (id: string) => void;
  onUpdateMarker?: (id: string, patch: Partial<Pick<SequenceMarker, "name" | "color">>) => void;
  onDeleteMarker?: (id: string) => void;
  onAddMarker?: () => void;
  onClearExportRange?: () => void;
  inspectorTab?: InspectorTab;
  onInspectorTabChange?: (tab: InspectorTab) => void;
  effectsCropFocusToken?: number;
  audioEffectsLabel?: string | null;
  audioEffectsStack?: import("../../clip-schema").A1AudioEffectStub[] | undefined;
  canEditAudioEffects?: boolean;
  onAudioEffectsChange?: (effects: import("../../clip-schema").A1AudioEffectStub[] | undefined) => void;
};

export function InspectorPanel({
  clips,
  transitions,
  selectedTransition,
  sequenceFps,
  canEditTransitions,
  onAddTransition,
  onSetTransitionType,
  onUpdateTransition,
  onRemoveTransition,
  clip,
  textClip = null,
  onTextChange,
  previewAsset = null,
  sourceMarks,
  canEditClip,
  sourceDurationSecs,
  onChange,
  onDelete,
  deleteButtonLabel,
  selectedGap = null,
  onCloseAllGaps,
  onMove,
  onSplit,
  canSplit,
  canDetachAudio = false,
  onDetachAudio,
  audioMix = null,
  canEditAudio = false,
  onAudioChange,
  hasLinkedAudio = false,
  slipToolActive = false,
  sequenceWidth = 1920,
  sequenceHeight = 1080,
  clipOnV2Track = false,
  a1Clip = null,
  canEditA1Clip = false,
  a1SourceDurationSecs,
  onA1Change,
  onA1Delete,
  markers = [],
  selectedMarkerId = null,
  exportRange = { exportIn: null, exportOut: null },
  sequenceDuration = 0,
  onSelectMarker,
  onGoToMarker,
  onUpdateMarker,
  onDeleteMarker,
  onAddMarker,
  onClearExportRange,
  inspectorTab,
  onInspectorTabChange,
  effectsCropFocusToken = 0,
  audioEffectsLabel = null,
  audioEffectsStack,
  canEditAudioEffects = false,
  onAudioEffectsChange,
}: InspectorPanelProps) {
  const [internalTab, setInternalTab] = useState<InspectorTab>("edit");
  const tab = inspectorTab ?? internalTab;
  const setTab = (next: InspectorTab) => {
    onInspectorTabChange?.(next);
    if (inspectorTab === undefined) setInternalTab(next);
  };
  const showVideoColorEdit = !!(canEditClip && clip);
  const showStandaloneA1 =
    !!(a1Clip && a1Clip.linkState !== "linked" && canEditA1Clip && onA1Change);
  const showLinkedA1Note = !!(a1Clip?.linkState === "linked" && !clip);

  return (
    <aside className="inspector-panel" aria-label="Inspector">
      <div className="tab-strip tab-strip--inspector" role="tablist">
        <button
          type="button"
          role="tab"
          id="inspector-tab-edit"
          aria-selected={tab === "edit"}
          aria-controls="inspector-tabpanel-edit"
          className={`tab-strip__tab ${tab === "edit" ? "tab-strip__tab--active" : ""}`}
          onClick={() => setTab("edit")}
        >
          Edit
        </button>
        <button
          type="button"
          role="tab"
          id="inspector-tab-effects"
          aria-selected={tab === "effects"}
          aria-controls="inspector-tabpanel-effects"
          className={`tab-strip__tab ${tab === "effects" ? "tab-strip__tab--active" : ""}`}
          title="Per-clip speed and filter stack"
          onClick={() => setTab("effects")}
        >
          Effects
        </button>
        <button
          type="button"
          role="tab"
          id="inspector-tab-audio-effects"
          aria-selected={tab === "audioEffects"}
          aria-controls="inspector-tabpanel-audio-effects"
          className={`tab-strip__tab ${tab === "audioEffects" ? "tab-strip__tab--active" : ""}`}
          title="Per-clip audio filter stack (A1 bed)"
          onClick={() => setTab("audioEffects")}
        >
          Audio FX
        </button>
        <button
          type="button"
          role="tab"
          id="inspector-tab-transitions"
          aria-selected={tab === "transitions"}
          aria-controls="inspector-tabpanel-transitions"
          className={`tab-strip__tab ${tab === "transitions" ? "tab-strip__tab--active" : ""}`}
          title="Cross dissolve at cut between adjacent V1 clips"
          onClick={() => setTab("transitions")}
        >
          Transitions
        </button>
      </div>
      <div className="inspector-panel__body">
        {tab === "edit" && (
          <div
            role="tabpanel"
            id="inspector-tabpanel-edit"
            aria-labelledby="inspector-tab-edit"
          >
            {onAddMarker && onSelectMarker && onGoToMarker && onUpdateMarker && onDeleteMarker && onClearExportRange ? (
              <SequenceMarkersSection
                markers={markers}
                selectedMarkerId={selectedMarkerId}
                exportRange={exportRange}
                sequenceDuration={sequenceDuration}
                sequenceFps={sequenceFps}
                onSelectMarker={onSelectMarker}
                onGoToMarker={onGoToMarker}
                onUpdateMarker={onUpdateMarker}
                onDeleteMarker={onDeleteMarker}
                onAddMarker={onAddMarker}
                onClearExportRange={onClearExportRange}
              />
            ) : null}
            {showVideoColorEdit && clip && (
              <div className="inspector-chrome inspector-chrome--stub">
                <p className="inspector-chrome__meta">
                  <strong>{clip.label}</strong>
                </p>
                {canDetachAudio && onDetachAudio && (
                  <button type="button" className="btn btn--compact" onClick={onDetachAudio}>
                    Detach audio to A1
                  </button>
                )}
                <InspectorStubSections
                  clip={clip}
                  disabled={!canEditClip}
                  showPipPresets={clipOnV2Track}
                  sequenceWidth={sequenceWidth}
                  sequenceHeight={sequenceHeight}
                  onChange={onChange}
                />
              </div>
            )}

            {showStandaloneA1 && a1Clip && onA1Change && (
              <InspectorA1ClipSection
                clip={a1Clip}
                canEdit={canEditA1Clip}
                sourceDurationSecs={a1SourceDurationSecs}
                onChange={onA1Change}
                onDelete={() => onA1Delete?.()}
              />
            )}

            {showLinkedA1Note && (
              <p className="muted small inspector-chrome__hint">
                Linked to video on V1 — select the video clip for color and transform. Adjust mix
                below or on the paired V1 clip.
              </p>
            )}

            {audioMix && onAudioChange && (showVideoColorEdit || showStandaloneA1 || showLinkedA1Note) && (
              <InspectorAudioSection
                mix={audioMix}
                disabled={!canEditAudio}
                onChange={onAudioChange}
              />
            )}

            {clip && canEditClip && (
              <InspectorSplitAvSection
                clip={clip}
                sourceDurationSecs={sourceDurationSecs}
                disabled={!canEditClip}
                hasLinkedAudio={hasLinkedAudio}
                onChange={onChange}
              />
            )}

            {selectedGap && onCloseAllGaps && (
              <div className="inspector-chrome inspector-chrome--gap">
                <p className="inspector-chrome__meta">
                  <strong>Timeline gap</strong>
                </p>
                <p className="muted small">{selectedGap.duration.toFixed(2)} s empty span</p>
                <button type="button" className="btn danger" onClick={onCloseAllGaps}>
                  Close all gaps (ripple)
                </button>
              </div>
            )}

            {previewAsset &&
              !canEditClip &&
              !selectedGap &&
              !showStandaloneA1 &&
              !showLinkedA1Note && (
              <div className="inspector-chrome inspector-chrome--preview">
                <p className="inspector-chrome__meta">
                  <strong>{previewAsset.name}</strong>
                </p>
                <p className="muted small inspector-chrome__hint">
                  Source monitor — click the timeline with program focus to trim or edit.
                </p>
              </div>
            )}
            {textClip && onTextChange ? (
              <TitleClipSection clip={textClip} canEdit={canEditClip} onChange={onTextChange} />
            ) : null}
            {clip && canEditClip && (
              <div className="inspector-panel__edit-core">
                <Inspector
                  clip={clip}
                  canEditClip={canEditClip}
                  slipToolActive={slipToolActive}
                  sourceDurationSecs={sourceDurationSecs}
                  onChange={onChange}
                  onDelete={onDelete}
                  deleteButtonLabel={deleteButtonLabel}
                  onMove={onMove}
                  onSplit={onSplit}
                  canSplit={canSplit}
                />
              </div>
            )}
            {!clip && !textClip && !selectedGap && !showStandaloneA1 && !showLinkedA1Note && (
              <p className="muted small inspector-empty-hint">
                Select a clip on the timeline (program focus) to edit.
              </p>
            )}
          </div>
        )}
        {tab === "effects" && (
          <div
            role="tabpanel"
            id="inspector-tabpanel-effects"
            aria-labelledby="inspector-tab-effects"
          >
            <InspectorEffectsTab
              clip={clip}
              canEditClip={canEditClip}
              sourceAsset={previewAsset}
              sourceMarks={sourceMarks}
              onChange={onChange}
              preferAddKind={effectsCropFocusToken != null && effectsCropFocusToken > 0 ? "crop" : undefined}
            />
          </div>
        )}
        {tab === "audioEffects" && (
          <div
            role="tabpanel"
            id="inspector-tabpanel-audio-effects"
            aria-labelledby="inspector-tab-audio-effects"
          >
            {audioEffectsLabel && onAudioEffectsChange ? (
              <InspectorAudioEffectsTab
                label={audioEffectsLabel}
                effects={audioEffectsStack}
                canEdit={canEditAudioEffects}
                onChange={onAudioEffectsChange}
              />
            ) : (
              <p className="muted small inspector-empty-hint">
                Select a V1 clip with linked audio or a standalone A1 clip.
              </p>
            )}
          </div>
        )}
        {tab === "transitions" && (
          <div
            role="tabpanel"
            id="inspector-tabpanel-transitions"
            aria-labelledby="inspector-tab-transitions"
          >
            <InspectorTransitionsTab
              clips={clips}
              transitions={transitions}
              selectedClip={clip}
              selectedTransition={selectedTransition}
              sequenceFps={sequenceFps}
              canEdit={canEditTransitions}
              onAddTransition={onAddTransition}
              onSetTransitionType={onSetTransitionType}
              onUpdateTransition={onUpdateTransition}
              onRemoveTransition={onRemoveTransition}
            />
          </div>
        )}
      </div>
    </aside>
  );
}