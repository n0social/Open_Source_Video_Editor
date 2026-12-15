import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { findSlideNeighbors } from "../../lib/slideEdit";
import { BIN_ASSET_DRAG_MIME } from "./MediaBinPanel";
import { collectSnapTargets, snapTimelineTime } from "../../lib/snap";
import { pxPerSecFromZoomPercent, zoomPercentFromWheel } from "../../lib/timelineConstants";
import { isA1Clip } from "../../lib/a1Track";
import { clipHasFxBadge, enabledEffectCount } from "../../lib/clipEffects";
import { isTextClip, isTimelineClip, isTimelineGap, trackItemDuration } from "../../lib/timelineTrack";
import { buildV1TimelineLayout, framesFromSecs } from "../../lib/transitions";
import { transitionCatalogEntry } from "../../lib/transitionCatalog";
import { buildV2TimelineLayout } from "../../lib/v2Track";
import { effectiveExportRange } from "../../lib/sequenceMarkers";
import {
  MARKER_COLOR_HEX,
  type A1TrackItem,
  type DeleteMode,
  type MediaAsset,
  type SequenceExportRange,
  type SequenceMarker,
  type TimelineClip,
  type TimelineTrackItem,
  type TimelineTransition,
  type VideoTrackId,
} from "../../types";
import type { TimelineTool } from "../../hooks/useEditor";
import { WaveformStrip } from "./WaveformStrip";
import type { OseprojSequence } from "../../oseproj";
import { SequenceChromeMenus } from "./SequenceChromeMenus";

type ToolButton = { id: TimelineTool | "crop" | "text"; label: string; icon: string };

const TOOL_BUTTONS: ToolButton[] = [
  { id: "select", label: "Selection", icon: "↖" },
  { id: "hand", label: "Hand (pan)", icon: "✋" },
  { id: "razor", label: "Razor", icon: "✂" },
  { id: "crop", label: "Crop", icon: "▭" },
  { id: "ripple", label: "Ripple edit", icon: "⇄" },
  { id: "rolling", label: "Rolling edit", icon: "⫽" },
  { id: "slip", label: "Slip edit", icon: "⇔" },
  { id: "slide", label: "Slide edit", icon: "⇉" },
  { id: "text", label: "Text", icon: "T" },
];

const TRACK_ROW_COMPACT = 48;
const TRACK_ROW_AUDIO_EXPANDED = 88;

export type TimelineChromeProps = {
  clips: TimelineTrackItem[];
  v2Clips?: TimelineTrackItem[];
  v1Hidden?: boolean;
  v2Hidden?: boolean;
  v1Locked?: boolean;
  v2Locked?: boolean;
  onToggleVideoTrackFlag?: (track: VideoTrackId, flag: "hidden" | "locked", value: boolean) => void;
  transitions?: TimelineTransition[];
  selectedTransitionId?: string | null;
  onSelectTransition?: (id: string) => void;
  onBeginTransitionResize?: () => void;
  onResizeTransition?: (id: string, durationFrames: number, skipHistory?: boolean) => void;
  a1Clips: A1TrackItem[];
  a1Expanded: boolean;
  onA1ExpandedChange: (expanded: boolean) => void;
  a1Solo?: boolean;
  onA1SoloChange?: (solo: boolean) => void;
  assets: MediaAsset[];
  selectedId: string | null;
  playhead: number;
  duration: number;
  sequenceFps: number;
  sequence?: OseprojSequence;
  onSequenceChange?: (next: OseprojSequence) => void;
  zoomPercent: number;
  onZoomChange: (percent: number) => void;
  snapEnabled: boolean;
  onSnapChange: (enabled: boolean) => void;
  activeTool: TimelineTool;
  onActiveToolChange: (tool: TimelineTool) => void;
  canUseCropTool?: boolean;
  onCropTool?: () => void;
  canTrim: boolean;
  onSelect: (id: string) => void;
  onScrub: (t: number) => void;
  onSlice?: () => void;
  canSlice?: boolean;
  onSliceAtTime?: (time: number) => void;
  canSliceAtTime?: (time: number) => boolean;
  onDropBinAsset?: (assetId: string, dropTime: number) => void;
  onDropBinAssetOnV2?: (assetId: string, dropTime: number) => void;
  onAddTextAtV2?: (time: number) => void;
  onDropBinAssetOnA1?: (assetId: string, dropTime: number) => void;
  onBeginTrimGesture?: () => void;
  onTrimClip?: (
    id: string,
    patch: Partial<TimelineClip>,
    skipHistory?: boolean,
    options?: { rippleTrim?: boolean },
  ) => void;
  clipThumbnails?: Record<string, string | null>;
  defaultDeleteMode?: DeleteMode;
  onDefaultDeleteModeChange?: (mode: DeleteMode) => void;
  canReplaceFromSource?: boolean;
  onReplaceClipFromSource?: (clipId: string) => void;
  canRollingEdit?: boolean;
  onBeginRollingGesture?: () => void;
  onRollingEdit?: (
    leftId: string,
    rightId: string,
    leftTrimOut: number,
    rightTrimIn: number,
    skipHistory?: boolean,
  ) => void;
  canSlipEdit?: boolean;
  onBeginSlipGesture?: () => void;
  onSlipEdit?: (
    clipId: string,
    delta: number,
    initial: {
      trimIn: number;
      trimOut: number;
      audioTrimIn?: number;
      audioTrimOut?: number;
    },
    skipHistory?: boolean,
  ) => void;
  canSlideEdit?: boolean;
  onBeginSlideGesture?: () => void;
  onSlideEdit?: (
    clipId: string,
    prevId: string,
    nextId: string,
    delta: number,
    initial: { prevTrimOut: number; nextTrimIn: number },
    skipHistory?: boolean,
  ) => void;
  markers?: SequenceMarker[];
  selectedMarkerId?: string | null;
  exportRange?: SequenceExportRange;
  onSelectMarker?: (id: string) => void;
  onGoToMarker?: (id: string) => void;
};

export function TimelineChrome({
  clips,
  v2Clips = [],
  v1Hidden = false,
  v2Hidden = false,
  v1Locked = false,
  v2Locked = false,
  onToggleVideoTrackFlag,
  transitions = [],
  selectedTransitionId = null,
  onSelectTransition,
  onBeginTransitionResize,
  onResizeTransition,
  a1Clips,
  a1Expanded,
  onA1ExpandedChange,
  a1Solo = false,
  onA1SoloChange,
  assets,
  selectedId,
  playhead,
  duration,
  sequenceFps,
  sequence,
  onSequenceChange,
  zoomPercent,
  onZoomChange,
  snapEnabled,
  onSnapChange,
  activeTool,
  onActiveToolChange,
  canUseCropTool = false,
  onCropTool,
  canTrim,
  onSelect,
  onScrub,
  onSlice,
  canSlice = false,
  onSliceAtTime,
  canSliceAtTime,
  onDropBinAsset,
  onDropBinAssetOnV2,
  onAddTextAtV2,
  onDropBinAssetOnA1,
  onBeginTrimGesture,
  onTrimClip,
  clipThumbnails,
  defaultDeleteMode = "lift",
  onDefaultDeleteModeChange,
  canReplaceFromSource = false,
  onReplaceClipFromSource,
  canRollingEdit = false,
  onBeginRollingGesture,
  onRollingEdit,
  canSlipEdit = false,
  onBeginSlipGesture,
  onSlipEdit,
  canSlideEdit = false,
  onBeginSlideGesture,
  onSlideEdit,
  markers = [],
  selectedMarkerId = null,
  exportRange = { exportIn: null, exportOut: null },
  onSelectMarker,
  onGoToMarker,
}: TimelineChromeProps) {
  const clipMenuId = useId();
  const [clipMenu, setClipMenu] = useState<{ clipId: string; x: number; y: number } | null>(null);
  const pxPerSec = pxPerSecFromZoomPercent(zoomPercent);
  const width = Math.max(duration * pxPerSec, 480);

  useEffect(() => {
    if (!clipMenu) return;
    const close = () => setClipMenu(null);
    const onPointer = (e: MouseEvent) => {
      const menu = document.getElementById(clipMenuId);
      if (menu?.contains(e.target as Node)) return;
      close();
    };
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("scroll", close, true);
    };
  }, [clipMenu, clipMenuId]);
  const trackRowH = TRACK_ROW_COMPACT;
  const a1RowH = a1Expanded ? TRACK_ROW_AUDIO_EXPANDED : TRACK_ROW_COMPACT;
  const razorMode = activeTool === "razor";
  const handMode = activeTool === "hand";
  const rollingMode = activeTool === "rolling";
  const slipMode = activeTool === "slip";
  const slideMode = activeTool === "slide";
  const textMode = activeTool === "text";
  const slideNeighbors = useMemo(() => {
    if (!selectedId || !slideMode) return null;
    return findSlideNeighbors(clips, selectedId);
  }, [clips, selectedId, slideMode]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const panRef = useRef<{ active: boolean; startX: number; startScroll: number } | null>(null);
  const trimRef = useRef<{
    clipId: string;
    edge: "in" | "out";
    startX: number;
    timelineOffset: number;
    initialTrimIn: number;
    initialTrimOut: number;
    len: number;
    rippleTrim: boolean;
    timelineOutFixed: number;
  } | null>(null);
  const rollingRef = useRef<{
    leftId: string;
    rightId: string;
    cutTimeline: number;
    initialLeftTrimOut: number;
    initialRightTrimIn: number;
  } | null>(null);
  const transitionResizeRef = useRef<{
    id: string;
    edge: "start" | "end";
    startX: number;
    initialDurationSecs: number;
  } | null>(null);

  const slipRef = useRef<{
    clipId: string;
    startX: number;
    initialTrimIn: number;
    initialTrimOut: number;
    initialAudioTrimIn?: number;
    initialAudioTrimOut?: number;
  } | null>(null);
  const slideRef = useRef<{
    clipId: string;
    prevId: string;
    nextId: string;
    startX: number;
    initialPrevTrimOut: number;
    initialNextTrimIn: number;
  } | null>(null);

  const assetById = useCallback(
    (id: string) => assets.find((a) => a.id === id),
    [assets],
  );

  const maybeSnap = useCallback(
    (time: number, excludeClipId?: string) => {
      if (!snapEnabled) return time;
      const targets = collectSnapTargets(clips, playhead, sequenceFps, {
        excludeClipId,
        includePlayhead: true,
      });
      return snapTimelineTime(time, pxPerSec, targets, sequenceFps).time;
    },
    [clips, playhead, pxPerSec, sequenceFps, snapEnabled],
  );

  const timeFromClientX = useCallback(
    (clientX: number, container: HTMLElement) => {
      const rect = container.getBoundingClientRect();
      const x = clientX - rect.left + container.scrollLeft;
      return x / pxPerSec;
    },
    [pxPerSec],
  );

  useEffect(() => {
    const onMove = (ev: PointerEvent) => {
      const pan = panRef.current;
      const scrollEl = scrollRef.current;
      if (pan?.active && scrollEl) {
        const dx = ev.clientX - pan.startX;
        scrollEl.scrollLeft = pan.startScroll - dx;
        return;
      }
      const slip = slipRef.current;
      if (slip && onSlipEdit && scrollEl) {
        const delta = (ev.clientX - slip.startX) / pxPerSec;
        onSlipEdit(
          slip.clipId,
          delta,
          {
            trimIn: slip.initialTrimIn,
            trimOut: slip.initialTrimOut,
            audioTrimIn: slip.initialAudioTrimIn,
            audioTrimOut: slip.initialAudioTrimOut,
          },
          true,
        );
        return;
      }
      const slide = slideRef.current;
      if (slide && onSlideEdit && scrollEl) {
        const delta = (ev.clientX - slide.startX) / pxPerSec;
        onSlideEdit(
          slide.clipId,
          slide.prevId,
          slide.nextId,
          delta,
          {
            prevTrimOut: slide.initialPrevTrimOut,
            nextTrimIn: slide.initialNextTrimIn,
          },
          true,
        );
        return;
      }
      const trResize = transitionResizeRef.current;
      if (trResize && onResizeTransition && scrollEl) {
        const delta = (ev.clientX - trResize.startX) / pxPerSec;
        const newSecs =
          trResize.initialDurationSecs + (trResize.edge === "end" ? delta : -delta);
        if (newSecs > 1 / Math.max(sequenceFps, 1)) {
          onResizeTransition(
            trResize.id,
            framesFromSecs(newSecs, sequenceFps),
            true,
          );
        }
        return;
      }
      const rolling = rollingRef.current;
      if (rolling && onRollingEdit && scrollEl) {
        let t = timeFromClientX(ev.clientX, scrollEl);
        t = maybeSnap(t);
        const delta = t - rolling.cutTimeline;
        onRollingEdit(
          rolling.leftId,
          rolling.rightId,
          rolling.initialLeftTrimOut + delta,
          rolling.initialRightTrimIn + delta,
          true,
        );
        return;
      }
      const trim = trimRef.current;
      if (!trim || !onTrimClip || !scrollEl) return;
      let t = timeFromClientX(ev.clientX, scrollEl);
      t = maybeSnap(t, trim.clipId);
      const rippleOpts = trim.rippleTrim ? { rippleTrim: true as const } : undefined;
      if (trim.edge === "in" && trim.rippleTrim) {
        const timelineOut = trim.timelineOutFixed;
        const newTimelineIn = Math.min(t, timelineOut - 0.1);
        const newDuration = timelineOut - newTimelineIn;
        const newTrimIn = trim.initialTrimOut - newDuration;
        onTrimClip(trim.clipId, { trimIn: newTrimIn }, true, rippleOpts);
      } else if (trim.edge === "in") {
        const delta = t - trim.timelineOffset;
        const newTrimIn = trim.initialTrimIn + delta;
        onTrimClip(trim.clipId, { trimIn: newTrimIn }, true);
      } else {
        const delta = t - (trim.timelineOffset + trim.len);
        const newTrimOut = trim.initialTrimOut + delta;
        onTrimClip(trim.clipId, { trimOut: newTrimOut }, true, rippleOpts);
      }
    };

    const onUp = () => {
      if (panRef.current) panRef.current = null;
      if (trimRef.current) trimRef.current = null;
      rollingRef.current = null;
      slipRef.current = null;
      slideRef.current = null;
      transitionResizeRef.current = null;
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [
    maybeSnap,
    onResizeTransition,
    onRollingEdit,
    onSlideEdit,
    onSlipEdit,
    onTrimClip,
    pxPerSec,
    sequenceFps,
    timeFromClientX,
  ]);

  const startPan = (clientX: number) => {
    const scroll = scrollRef.current;
    if (!scroll) return;
    panRef.current = { active: true, startX: clientX, startScroll: scroll.scrollLeft };
  };

  const onWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      onZoomChange(zoomPercentFromWheel(e.deltaY, zoomPercent));
    }
  };

  const { blocks: layoutBlocks, transitionViews } = useMemo(
    () => buildV1TimelineLayout(clips, transitions, sequenceFps),
    [clips, transitions, sequenceFps],
  );
  const v1Blocks = layoutBlocks.map(({ item, timelineOffset, len }) => ({
    item,
    timelineOffset,
    len,
    left: timelineOffset * pxPerSec,
    w: Math.max(len * pxPerSec, isTimelineGap(item) ? 12 : 24),
  }));
  const v2Blocks = useMemo(() => {
    const { blocks } = buildV2TimelineLayout(v2Clips);
    return blocks.map(({ item, timelineOffset, len }) => ({
      item,
      timelineOffset,
      len,
      left: timelineOffset * pxPerSec,
      w: Math.max(len * pxPerSec, isTimelineGap(item) ? 12 : 24),
    }));
  }, [v2Clips, pxPerSec]);
  const transitionBlocks = transitionViews.map((tv) => ({
    ...tv,
    left: (tv.centerTime - tv.durationSecs / 2) * pxPerSec,
    w: Math.max(tv.durationSecs * pxPerSec, 20),
  }));

  const exportSpan = useMemo(
    () => effectiveExportRange(exportRange, duration),
    [duration, exportRange],
  );

  let a1Offset = 0;
  const a1Blocks = a1Clips.map((item) => {
    const len = trackItemDuration(item);
    const left = a1Offset * pxPerSec;
    const w = Math.max(len * pxPerSec, isTimelineGap(item) ? 12 : 24);
    const timelineOffset = a1Offset;
    a1Offset += len;
    return { item, left, w, timelineOffset, len };
  });

  return (
    <section className="timeline-chrome" aria-label="Timeline">
      <div className="timeline-chrome__toolbar">
        <div className="timeline-tools" role="toolbar" aria-label="Timeline tools">
          {TOOL_BUTTONS.map((tool) => {
            const id = tool.id;
            const isCoreTool =
              id === "select" ||
              id === "razor" ||
              id === "hand" ||
              id === "ripple" ||
              id === "rolling" ||
              id === "slip" ||
              id === "slide" ||
              id === "text";
            const isCropTool = id === "crop";
            const toolEnabled = isCoreTool || (isCropTool && canUseCropTool);
            const active = isCoreTool && activeTool === id;
            return (
              <button
                key={tool.id}
                type="button"
                className={`timeline-tools__btn ${active ? "timeline-tools__btn--active" : ""}`}
                title={
                  id === "crop"
                    ? canUseCropTool
                      ? `${tool.label} — open Effects crop on selected V clip`
                      : `${tool.label} — select a V1/V2 clip (program focus)`
                    : id === "razor"
                    ? `${tool.label} — click a clip to split`
                    : id === "hand"
                      ? `${tool.label} — drag to pan · middle-mouse drag`
                      : id === "select"
                        ? `${tool.label} — drag trim handles on selected clip`
                        : id === "ripple"
                          ? `${tool.label} — ripple trim handles (fixed out on head trim)`
                          : id === "rolling"
                            ? `${tool.label} — drag a cut between two clips`
                            : id === "slip"
                              ? `${tool.label} — drag selected clip to slip source`
                              : id === "slide"
                                ? `${tool.label} — drag selected clip to slide on timeline`
                                : id === "text"
                                  ? `${tool.label} — click V2 to add a title clip`
                                  : `${tool.label} (coming soon)`
                }
                aria-label={tool.label}
                aria-pressed={isCoreTool ? active : undefined}
                disabled={!toolEnabled}
                onClick={() => {
                  if (isCropTool) {
                    onCropTool?.();
                    return;
                  }
                  if (isCoreTool) onActiveToolChange(id as TimelineTool);
                }}
              >
                {tool.icon}
              </button>
            );
          })}
        </div>
        {sequence && onSequenceChange ? (
          <SequenceChromeMenus sequence={sequence} onSequenceChange={onSequenceChange} />
        ) : (
          <div className="timeline-chrome__options">
            <button type="button" className="btn btn--compact" disabled>
              16:9 ▾
            </button>
            <button type="button" className="btn btn--compact" disabled>
              Full ▾
            </button>
          </div>
        )}
      </div>

      <div className="timeline-chrome__tracks">
        <div className="track-headers" aria-label="Track headers">
          <TrackHeader
            id="V2"
            type="video"
            active
            label="Video 2 — overlay"
            rowHeight={trackRowH}
            hidden={v2Hidden}
            locked={v2Locked}
            onToggleHidden={
              onToggleVideoTrackFlag
                ? () => onToggleVideoTrackFlag("v2", "hidden", !v2Hidden)
                : undefined
            }
            onToggleLocked={
              onToggleVideoTrackFlag
                ? () => onToggleVideoTrackFlag("v2", "locked", !v2Locked)
                : undefined
            }
          />
          <TrackHeader
            id="V1"
            type="video"
            active
            label="Video 1 — primary"
            rowHeight={trackRowH}
            hidden={v1Hidden}
            locked={v1Locked}
            onToggleHidden={
              onToggleVideoTrackFlag
                ? () => onToggleVideoTrackFlag("v1", "hidden", !v1Hidden)
                : undefined
            }
            onToggleLocked={
              onToggleVideoTrackFlag
                ? () => onToggleVideoTrackFlag("v1", "locked", !v1Locked)
                : undefined
            }
          />
          <TrackHeader
            id="A1"
            type="audio"
            active
            label="Audio 1"
            rowHeight={a1RowH}
            expanded={a1Expanded}
            onToggleExpand={() => onA1ExpandedChange(!a1Expanded)}
            solo={a1Solo}
            onToggleSolo={
              onA1SoloChange ? () => onA1SoloChange(!a1Solo) : undefined
            }
          />
          <TrackHeader
            id="A2"
            type="audio"
            disabled
            label="Future track"
            rowHeight={trackRowH}
            hideTrackControls
          />
        </div>
        <div
          ref={scrollRef}
          className={`timeline-chrome__scroll ${handMode ? "timeline-chrome__scroll--hand" : ""}`}
          onWheel={onWheel}
          onPointerDown={(e) => {
            if (e.button === 1 || (handMode && e.button === 0)) {
              e.preventDefault();
              startPan(e.clientX);
            }
          }}
          onClick={(e) => {
            if (handMode || panRef.current) return;
            const el = e.currentTarget;
            const t = maybeSnap(timeFromClientX(e.clientX, el));
            onScrub(t);
          }}
        >
          <div
            className="timeline-chrome__lanes"
            style={{ width, minHeight: trackRowH * 2 + a1RowH * 2 + 12 }}
          >
            {duration > 0 && (
              <div className="timeline-marker-layer" aria-hidden={markers.length === 0 && !exportSpan}>
                {exportSpan ? (
                  <>
                    {exportSpan.start > 0 ? (
                      <div
                        className="timeline-export-shade timeline-export-shade--out"
                        style={{ left: 0, width: exportSpan.start * pxPerSec }}
                      />
                    ) : null}
                    <div
                      className="timeline-export-in"
                      style={{ left: exportSpan.start * pxPerSec }}
                      title="Export in"
                    />
                    <div
                      className="timeline-export-out"
                      style={{ left: exportSpan.end * pxPerSec }}
                      title="Export out"
                    />
                    {exportSpan.end < duration ? (
                      <div
                        className="timeline-export-shade timeline-export-shade--out"
                        style={{
                          left: exportSpan.end * pxPerSec,
                          width: (duration - exportSpan.end) * pxPerSec,
                        }}
                      />
                    ) : null}
                  </>
                ) : null}
                {markers.map((m) => {
                  const selected = m.id === selectedMarkerId;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      className={`timeline-marker-pin ${selected ? "timeline-marker-pin--selected" : ""}`}
                      style={{
                        left: m.time * pxPerSec,
                        color: MARKER_COLOR_HEX[m.color],
                      }}
                      title={`${m.name} (${m.time.toFixed(2)}s)`}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        onSelectMarker?.(m.id);
                        onGoToMarker?.(m.id);
                      }}
                    />
                  );
                })}
              </div>
            )}
            <div
              className={`track-lane track-lane--active track-lane--v2 ${v2Hidden ? "track-lane--dim" : ""}`}
              style={{ height: trackRowH }}
              aria-label="Video track V2"
              onDragOver={(ev) => {
                if (v2Locked || !onDropBinAssetOnV2 || !ev.dataTransfer.types.includes(BIN_ASSET_DRAG_MIME)) {
                  return;
                }
                ev.preventDefault();
                ev.dataTransfer.dropEffect = "copy";
              }}
              onClick={(ev) => {
                if (!textMode || !onAddTextAtV2 || v2Locked || handMode) return;
                ev.stopPropagation();
                const scrollEl = scrollRef.current;
                const rect = ev.currentTarget.getBoundingClientRect();
                const scrollLeft = scrollEl?.scrollLeft ?? 0;
                const x = ev.clientX - rect.left + scrollLeft;
                const t = maybeSnap(x / pxPerSec);
                onAddTextAtV2(t);
              }}
              onDrop={(ev) => {
                if (v2Locked || !onDropBinAssetOnV2) return;
                const assetId = ev.dataTransfer.getData(BIN_ASSET_DRAG_MIME);
                if (!assetId) return;
                ev.preventDefault();
                ev.stopPropagation();
                const scrollEl = scrollRef.current;
                const rect = ev.currentTarget.getBoundingClientRect();
                const scrollLeft = scrollEl?.scrollLeft ?? 0;
                const x = ev.clientX - rect.left + scrollLeft;
                const t = maybeSnap(x / pxPerSec);
                onDropBinAssetOnV2(assetId, t);
              }}
            >
              {!v2Hidden
                ? v2Blocks.map(({ item, left, w }) => {
                    const selected = selectedId === item.id;
                    if (isTimelineGap(item)) {
                      return (
                        <div
                          key={item.id}
                          className={`gap-block-wrap ${selected ? "gap-block-wrap--selected" : ""}`}
                          style={{ left, width: w, top: 6 }}
                        >
                          <button
                            type="button"
                            className={`gap-block ${selected ? "selected" : ""}`}
                            onClick={(ev) => {
                              ev.stopPropagation();
                              onSelect(item.id);
                            }}
                            title={`Gap ${item.duration.toFixed(2)}s`}
                          >
                            <span className="gap-block__label">Gap</span>
                          </button>
                        </div>
                      );
                    }
                    if (isTextClip(item)) {
                      return (
                        <div
                          key={item.id}
                          className={`clip-block-wrap clip-block-wrap--v2 clip-block-wrap--text ${selected ? "clip-block-wrap--selected" : ""}`}
                          style={{ left, width: w, top: 6 }}
                        >
                          <button
                            type="button"
                            className={`clip-block clip-block--v2 clip-block--text ${selected ? "selected" : ""}`}
                            onClick={(ev) => {
                              ev.stopPropagation();
                              onSelect(item.id);
                            }}
                            title={item.style.text}
                          >
                            <span className="clip-label clip-label--text">T · {item.style.text}</span>
                          </button>
                        </div>
                      );
                    }
                    const clip = item;
                    const thumbKey = clip.assetId;
                    const thumbSrc = clipThumbnails?.[thumbKey] ?? null;
                    return (
                      <div
                        key={clip.id}
                        className={`clip-block-wrap clip-block-wrap--v2 ${selected ? "clip-block-wrap--selected" : ""}`}
                        style={{ left, width: w, top: 6 }}
                      >
                        <button
                          type="button"
                          className={`clip-block clip-block--v2 ${selected ? "selected" : ""}`}
                          onClick={(ev) => {
                            ev.stopPropagation();
                            onSelect(clip.id);
                          }}
                          title={clip.label}
                        >
                          {thumbSrc ? (
                            <img className="clip-thumb" src={thumbSrc} alt="" draggable={false} />
                          ) : (
                            <span className="clip-thumb clip-thumb--placeholder" aria-hidden />
                          )}
                          <span className="clip-label">{clip.label}</span>
                          {clipHasFxBadge(clip) ? (
                            <span
                              className="clip-fx-badge"
                              aria-label={`${enabledEffectCount(clip.effects)} effects on clip`}
                            >
                              FX
                              {enabledEffectCount(clip.effects) > 0
                                ? ` ${enabledEffectCount(clip.effects)}`
                                : ""}
                            </span>
                          ) : null}
                        </button>
                      </div>
                    );
                  })
                : null}
              {duration > 0 && (
                <div className="playhead" style={{ left: playhead * pxPerSec }} aria-hidden />
              )}
            </div>
            <div
              className={`track-lane track-lane--active ${v1Hidden ? "track-lane--dim" : ""}`}
              style={{ height: trackRowH }}
              aria-label="Video track V1"
              onDragOver={(ev) => {
                if (v1Locked || !onDropBinAsset || !ev.dataTransfer.types.includes(BIN_ASSET_DRAG_MIME)) {
                  return;
                }
                if (!onDropBinAsset || !ev.dataTransfer.types.includes(BIN_ASSET_DRAG_MIME)) return;
                ev.preventDefault();
                ev.dataTransfer.dropEffect = "copy";
              }}
              onDrop={(ev) => {
                if (!onDropBinAsset) return;
                const assetId = ev.dataTransfer.getData(BIN_ASSET_DRAG_MIME);
                if (!assetId) return;
                ev.preventDefault();
                ev.stopPropagation();
                const scrollEl = scrollRef.current;
                const rect = ev.currentTarget.getBoundingClientRect();
                const scrollLeft = scrollEl?.scrollLeft ?? 0;
                const x = ev.clientX - rect.left + scrollLeft;
                const t = maybeSnap(x / pxPerSec);
                onDropBinAsset(assetId, t);
              }}
            >
              {v1Blocks.map(({ item, left, w, timelineOffset, len }, blockIndex) => {
                const selected = selectedId === item.id;
                if (isTimelineGap(item)) {
                  return (
                    <div
                      key={item.id}
                      className={`gap-block-wrap ${selected ? "gap-block-wrap--selected" : ""}`}
                      style={{ left, width: w, top: 6 }}
                    >
                      <button
                        type="button"
                        className={`gap-block ${selected ? "selected" : ""}`}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          onSelect(item.id);
                        }}
                        title={`Gap ${item.duration.toFixed(2)}s`}
                      >
                        <span className="gap-block__label">Gap</span>
                      </button>
                    </div>
                  );
                }
                if (!isTimelineClip(item)) return null;
                const clip = item;
                const nextItem = v1Blocks[blockIndex + 1]?.item;
                const nextClip =
                  nextItem && isTimelineClip(nextItem) ? nextItem : null;
                const thumbKey = clip.assetId;
                const thumbSrc = clipThumbnails?.[thumbKey] ?? null;
                const asset = assetById(clip.assetId);
                const slideNeighbor =
                  slideMode &&
                  slideNeighbors &&
                  (clip.id === slideNeighbors.prev.id
                    ? "prev"
                    : clip.id === slideNeighbors.next.id
                      ? "next"
                      : null);
                const slideCenter = slideMode && selected && slideNeighbors != null;
                return (
                  <div
                    key={clip.id}
                    className={`clip-block-wrap ${selected ? "clip-block-wrap--selected" : ""}${
                      slideNeighbor === "prev" ? " clip-block-wrap--slide-neighbor-prev" : ""
                    }${slideNeighbor === "next" ? " clip-block-wrap--slide-neighbor-next" : ""}`}
                    style={{ left, width: w, top: 6 }}
                  >
                    <button
                      type="button"
                      className={`clip-block ${selected ? "selected" : ""}${
                        slipMode && selected ? " clip-block--slip" : ""
                      }${slideCenter ? " clip-block--slide" : ""}${
                        slideNeighbor === "prev" ? " clip-block--slide-neighbor-prev" : ""
                      }${slideNeighbor === "next" ? " clip-block--slide-neighbor-next" : ""}`}
                      onContextMenu={(ev) => {
                        if (!onReplaceClipFromSource || !canReplaceFromSource) return;
                        ev.preventDefault();
                        onSelect(clip.id);
                        setClipMenu({ clipId: clip.id, x: ev.clientX, y: ev.clientY });
                      }}
                      onPointerDown={(ev) => {
                        if (ev.button !== 0) return;
                        if (slideMode && canSlideEdit && selected && onSlideEdit && slideNeighbors) {
                          ev.stopPropagation();
                          ev.preventDefault();
                          onBeginSlideGesture?.();
                          slideRef.current = {
                            clipId: clip.id,
                            prevId: slideNeighbors.prev.id,
                            nextId: slideNeighbors.next.id,
                            startX: ev.clientX,
                            initialPrevTrimOut: slideNeighbors.prev.trimOut,
                            initialNextTrimIn: slideNeighbors.next.trimIn,
                          };
                          return;
                        }
                        if (!slipMode || !canSlipEdit || !selected || !onSlipEdit) return;
                        ev.stopPropagation();
                        ev.preventDefault();
                        onBeginSlipGesture?.();
                        slipRef.current = {
                          clipId: clip.id,
                          startX: ev.clientX,
                          initialTrimIn: clip.trimIn,
                          initialTrimOut: clip.trimOut,
                          initialAudioTrimIn: clip.audioTrimIn,
                          initialAudioTrimOut: clip.audioTrimOut,
                        };
                      }}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        if (razorMode && onSliceAtTime) {
                          const rect = ev.currentTarget.getBoundingClientRect();
                          const xInClip = ev.clientX - rect.left;
                          const fraction = Math.max(0, Math.min(1, xInClip / w));
                          let splitTime = timelineOffset + fraction * len;
                          splitTime = maybeSnap(splitTime);
                          if (canSliceAtTime?.(splitTime) ?? true) {
                            onSliceAtTime(splitTime);
                          }
                          return;
                        }
                        onSelect(clip.id);
                      }}
                      title={clip.label}
                    >
                      {thumbSrc ? (
                        <img className="clip-thumb" src={thumbSrc} alt="" aria-hidden />
                      ) : (
                        <span className="clip-thumb clip-thumb--placeholder" aria-hidden />
                      )}
                      <span className="clip-label">{clip.label}</span>
                      {clipHasFxBadge(clip) ? (
                        <span
                          className="clip-fx-badge"
                          aria-label={`${enabledEffectCount(clip.effects)} effects on clip`}
                        >
                          FX
                          {enabledEffectCount(clip.effects) > 0
                            ? ` ${enabledEffectCount(clip.effects)}`
                            : ""}
                        </span>
                      ) : null}
                      {asset && !asset.hasVideo && (
                        <span className="clip-audio-badge" aria-hidden>
                          ♪
                        </span>
                      )}
                    </button>
                    {selected &&
                      canTrim &&
                      (activeTool === "select" || activeTool === "ripple") &&
                      onTrimClip && (
                      <>
                        <span
                          className="clip-trim-handle clip-trim-handle--in"
                          role="separator"
                          aria-label="Trim in"
                          onPointerDown={(ev) => {
                            ev.stopPropagation();
                            ev.preventDefault();
                            onBeginTrimGesture?.();
                            trimRef.current = {
                              clipId: clip.id,
                              edge: "in",
                              startX: ev.clientX,
                              timelineOffset,
                              initialTrimIn: clip.trimIn,
                              initialTrimOut: clip.trimOut,
                              len,
                              rippleTrim: activeTool === "ripple",
                              timelineOutFixed: timelineOffset + len,
                            };
                          }}
                        />
                        <span
                          className="clip-trim-handle clip-trim-handle--out"
                          role="separator"
                          aria-label="Trim out"
                          onPointerDown={(ev) => {
                            ev.stopPropagation();
                            ev.preventDefault();
                            onBeginTrimGesture?.();
                            trimRef.current = {
                              clipId: clip.id,
                              edge: "out",
                              startX: ev.clientX,
                              timelineOffset,
                              initialTrimIn: clip.trimIn,
                              initialTrimOut: clip.trimOut,
                              len,
                              rippleTrim: activeTool === "ripple",
                              timelineOutFixed: timelineOffset + len,
                            };
                          }}
                        />
                      </>
                    )}
                    {rollingMode &&
                      canRollingEdit &&
                      onRollingEdit &&
                      nextClip && (
                        <span
                          className="clip-rolling-handle"
                          role="separator"
                          aria-label="Rolling edit between clips"
                          onPointerDown={(ev) => {
                            ev.stopPropagation();
                            ev.preventDefault();
                            onBeginRollingGesture?.();
                            rollingRef.current = {
                              leftId: clip.id,
                              rightId: nextClip.id,
                              cutTimeline: timelineOffset + len,
                              initialLeftTrimOut: clip.trimOut,
                              initialRightTrimIn: nextClip.trimIn,
                            };
                          }}
                        />
                      )}
                  </div>
                );
              })}
              {transitionBlocks.map(({ transition, left, w, durationSecs }) => {
                const selected = selectedTransitionId === transition.id;
                const meta = transitionCatalogEntry(transition.type);
                return (
                  <div
                    key={transition.id}
                    className={`transition-block-wrap ${selected ? "transition-block-wrap--selected" : ""}`}
                    style={{ left, width: w, top: 6 }}
                  >
                    <button
                      type="button"
                      className={`transition-block ${selected ? "selected" : ""}`}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        onSelectTransition?.(transition.id);
                      }}
                      title={`${meta.label} at cut (${durationSecs.toFixed(2)}s overlap)`}
                    >
                      {meta.shortLabel}
                    </button>
                    {selected && canTrim && onResizeTransition && (
                      <>
                        <span
                          className="transition-handle transition-handle--in"
                          onPointerDown={(ev) => {
                            ev.stopPropagation();
                            ev.preventDefault();
                            onBeginTransitionResize?.();
                            transitionResizeRef.current = {
                              id: transition.id,
                              edge: "start",
                              startX: ev.clientX,
                              initialDurationSecs: durationSecs,
                            };
                          }}
                        />
                        <span
                          className="transition-handle transition-handle--out"
                          onPointerDown={(ev) => {
                            ev.stopPropagation();
                            ev.preventDefault();
                            onBeginTransitionResize?.();
                            transitionResizeRef.current = {
                              id: transition.id,
                              edge: "end",
                              startX: ev.clientX,
                              initialDurationSecs: durationSecs,
                            };
                          }}
                        />
                      </>
                    )}
                  </div>
                );
              })}
              {duration > 0 && (
                <div className="playhead" style={{ left: playhead * pxPerSec }} aria-hidden />
              )}
            </div>
            <div
              className="track-lane track-lane--audio"
              style={{ height: a1RowH }}
              aria-label="Audio track A1"
              onDragOver={(ev) => {
                if (!onDropBinAssetOnA1 || !ev.dataTransfer.types.includes(BIN_ASSET_DRAG_MIME)) {
                  return;
                }
                ev.preventDefault();
                ev.dataTransfer.dropEffect = "copy";
              }}
              onDrop={(ev) => {
                if (!onDropBinAssetOnA1) return;
                const assetId = ev.dataTransfer.getData(BIN_ASSET_DRAG_MIME);
                if (!assetId) return;
                ev.preventDefault();
                ev.stopPropagation();
                const scrollEl = scrollRef.current;
                const rect = ev.currentTarget.getBoundingClientRect();
                const scrollLeft = scrollEl?.scrollLeft ?? 0;
                const x = ev.clientX - rect.left + scrollLeft;
                const t = maybeSnap(x / pxPerSec);
                onDropBinAssetOnA1(assetId, t);
              }}
            >
              {a1Blocks.map(({ item, left, w, len }) => {
                const selected = selectedId === item.id;
                if (isTimelineGap(item)) {
                  return (
                    <div
                      key={item.id}
                      className={`gap-block-wrap gap-block-wrap--audio ${selected ? "gap-block-wrap--selected" : ""}`}
                      style={{ left, width: w, top: 6 }}
                    >
                      <button
                        type="button"
                        className={`gap-block ${selected ? "selected" : ""}`}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          onSelect(item.id);
                        }}
                        title={`Gap ${item.duration.toFixed(2)}s`}
                      >
                        <span className="gap-block__label">Gap</span>
                      </button>
                    </div>
                  );
                }
                if (!isA1Clip(item)) return null;
                const clip = item;
                const asset = assetById(clip.assetId);
                return (
                  <div
                    key={clip.id}
                    className={`clip-block-wrap clip-block-wrap--audio ${selected ? "clip-block-wrap--selected" : ""}`}
                    style={{ left, width: w, top: 4, height: a1RowH - 8 }}
                  >
                    <button
                      type="button"
                      className={`clip-block clip-block--audio ${selected ? "selected" : ""}`}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        onSelect(clip.id);
                      }}
                      title={clip.label}
                    >
                      <WaveformStrip
                        sourcePath={clip.sourcePath}
                        sourceDurationSecs={asset?.duration ?? len}
                        trimIn={clip.trimIn}
                        trimOut={clip.trimOut}
                        widthPx={Math.max(w - 4, 8)}
                        heightPx={a1RowH - 12}
                      />
                      <span className="clip-label clip-label--audio">{clip.label}</span>
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="track-lane track-lane--dim" style={{ height: trackRowH }} />
          </div>
        </div>
      </div>

      <footer className="timeline-chrome__footer">
        <label className="timeline-footer-control">
          <span>Zoom</span>
          <input
            type="range"
            min={25}
            max={300}
            value={zoomPercent}
            onChange={(e) => onZoomChange(Number(e.target.value))}
            aria-valuetext={`${zoomPercent}%`}
          />
          <span className="timeline-footer-control__value">{zoomPercent}%</span>
        </label>
        {onDefaultDeleteModeChange && (
          <label className="timeline-footer-control">
            <span>Delete</span>
            <select
              className="timeline-footer-select"
              value={defaultDeleteMode}
              onChange={(e) => onDefaultDeleteModeChange(e.target.value as DeleteMode)}
              aria-label="Default delete mode"
            >
              <option value="lift">Lift (leave gap)</option>
              <option value="ripple">Ripple (close gap)</option>
            </select>
          </label>
        )}
        <label className="timeline-footer-control timeline-footer-control--toggle">
          <span>Snapping</span>
          <input
            type="checkbox"
            checked={snapEnabled}
            onChange={(e) => onSnapChange(e.target.checked)}
            aria-keyshortcuts="S"
          />
        </label>
        {!razorMode && onSlice && (
          <button
            type="button"
            className="btn btn--compact"
            disabled={!canSlice}
            title="Split at playhead (C)"
            onClick={() => {
              if (canSlice) onSlice();
            }}
          >
            Split at playhead
          </button>
        )}
      </footer>
      {clipMenu && onReplaceClipFromSource ? (
        <ul
          id={clipMenuId}
          className="timeline-clip-menu"
          role="menu"
          style={{ left: clipMenu.x, top: clipMenu.y }}
        >
          <li role="none">
            <button
              type="button"
              role="menuitem"
              className="timeline-clip-menu__item"
              onClick={() => {
                onReplaceClipFromSource(clipMenu.clipId);
                setClipMenu(null);
              }}
            >
              Replace from source selection
            </button>
          </li>
        </ul>
      ) : null}
    </section>
  );
}

function TrackHeader({
  id,
  type,
  disabled,
  muted,
  active,
  label,
  expanded,
  onToggleExpand,
  solo,
  onToggleSolo,
  hidden,
  locked,
  onToggleHidden,
  onToggleLocked,
  hideTrackControls = false,
  rowHeight = TRACK_ROW_COMPACT,
}: {
  id: string;
  type: "video" | "audio";
  disabled?: boolean;
  muted?: boolean;
  active?: boolean;
  label?: string;
  expanded?: boolean;
  onToggleExpand?: () => void;
  solo?: boolean;
  onToggleSolo?: () => void;
  hidden?: boolean;
  locked?: boolean;
  onToggleHidden?: () => void;
  onToggleLocked?: () => void;
  hideTrackControls?: boolean;
  rowHeight?: number;
}) {
  return (
    <div
      className={`track-header ${disabled ? "track-header--disabled" : ""} ${muted || hidden ? "track-header--dim" : ""} ${active ? "track-header--active" : ""}`}
      title={label ?? id}
      style={{ height: rowHeight }}
    >
      <span className="track-header__id">{id}</span>
      {onToggleExpand && (
        <button
          type="button"
          className="track-header__expand"
          aria-expanded={expanded}
          aria-label={expanded ? "Collapse track height" : "Expand track height"}
          title={expanded ? "Collapse waveform height" : "Expand waveform height"}
          onClick={onToggleExpand}
        >
          {expanded ? "▾" : "▸"}
        </button>
      )}
      {hideTrackControls ? null : (
      <span className="track-header__icons">
        {onToggleLocked ? (
          <button
            type="button"
            className={`track-header__icon ${locked ? "track-header__icon--active" : ""}`}
            aria-label={locked ? `Unlock ${id}` : `Lock ${id}`}
            aria-pressed={locked}
            title={locked ? `Unlock ${id}` : `Lock ${id}`}
            onClick={onToggleLocked}
          >
            🔒
          </button>
        ) : (
          <button
            type="button"
            className="track-header__icon"
            disabled
            aria-label={`Lock ${id} (stub)`}
            title="Track lock (V1.16+)"
          >
            🔒
          </button>
        )}
        {onToggleSolo ? (
          <button
            type="button"
            className={`track-header__icon ${solo ? "track-header__icon--active" : ""}`}
            aria-label={solo ? `A1 solo on` : `Solo A1`}
            aria-pressed={solo}
            title="Solo A1 (mutes program video audio)"
            onClick={onToggleSolo}
          >
            S
          </button>
        ) : onToggleHidden ? (
          <button
            type="button"
            className={`track-header__icon ${hidden ? "track-header__icon--active" : ""}`}
            aria-label={hidden ? `Show ${id}` : `Hide ${id}`}
            aria-pressed={hidden}
            title={hidden ? `Show ${id} on timeline and export` : `Hide ${id}`}
            onClick={onToggleHidden}
          >
            👁
          </button>
        ) : (
          <button
            type="button"
            className="track-header__icon"
            disabled
            aria-label={type === "video" ? `Visibility ${id} (stub)` : `Mute ${id} (stub)`}
            title={type === "video" ? "Track visibility (stub)" : "Track mute (stub)"}
          >
            {type === "video" ? "👁" : "🔊"}
          </button>
        )}
      </span>
      )}
    </div>
  );
}