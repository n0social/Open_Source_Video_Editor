import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { effectiveClipVolume } from "../../lib/audioLevels";
import { withClipVideoDefaults } from "../../clip-schema";
import { clipColorCssFilter } from "../../lib/clipColorPreview";
import {
  clipEffectsPreviewFromEffects,
  mergeProgramCssFilter,
} from "../../lib/clipEffectsPreview";
import { clipTransformPreviewStyle } from "../../lib/clipTransformPreview";
import type { ProgramMonitorFit } from "../../lib/sequenceSettings";
import { safeMarginPercents } from "../../lib/sequenceSettings";
import { useStereoPeakMeter } from "../../hooks/useStereoPeakMeter";
import { mediaSrc } from "../../lib/tauri";
import {
  transitionLayerStyles,
  transitionPreviewShowsApproximateBadge,
  type TransitionPreviewBlend,
} from "../../lib/transitionPreview";
import { isTextClip, isTimelineClip } from "../../lib/timelineTrack";
import type { A1TimelineClip, TextTimelineClip, TimelineClip } from "../../types";
import { PeakMeter } from "./PeakMeter";
import { TransportBar, type TransportBarProps } from "./TransportBar";

function programClipLayer(
  clip: TimelineClip,
  programFit: ProgramMonitorFit,
  displayScale: number,
): {
  layerClass: string;
  layerStyle: CSSProperties | undefined;
  innerStyle: CSSProperties | undefined;
  videoClass: string;
  videoStyle: CSSProperties | undefined;
  vignetteStyle: CSSProperties | undefined;
} {
  const clipVideo = withClipVideoDefaults(clip);
  const layerStyle = clipTransformPreviewStyle(clipVideo.transform, clipVideo.video);
  const colorFilter = clipColorCssFilter(clip.color);
  const fx = clipEffectsPreviewFromEffects(clip.effects, { displayScale });
  const mergedFilter = mergeProgramCssFilter(colorFilter, fx.effectsFilter);
  const videoStyle: CSSProperties = {
    ...fx.videoStyle,
    ...(mergedFilter ? { filter: mergedFilter } : {}),
  };
  return {
    layerClass: `program-monitor__clip-layer program-monitor__clip-layer--${programFit}`,
    layerStyle,
    innerStyle: fx.innerStyle,
    videoClass: "program-monitor__video",
    videoStyle: Object.keys(videoStyle).length ? videoStyle : undefined,
    vignetteStyle: fx.vignetteStyle,
  };
}

export type ProgramMonitorProps = {
  isActive?: boolean;
  onActivate?: () => void;
  context: {
    clip: TimelineClip | TextTimelineClip;
    sourceTime: number;
    timelineOffset: number;
  } | null;
  /** V2 overlay layer (V1.16); composited above `context` at 100% opacity. */
  overlayContext?: {
    clip: TimelineClip | TextTimelineClip;
    sourceTime: number;
    timelineOffset: number;
  } | null;
  transitionBlend?: TransitionPreviewBlend | null;
  isPlaying: boolean;
  playbackRate?: number;
  playhead: number;
  duration: number;
  onTogglePlay: () => void;
  onScrub?: (t: number) => void;
  /** Advance playhead without stopping transport (multi-clip program playback). */
  onProgramAdvance?: (time: number) => void;
  /** Fired once when the monitor reaches the active clip trim-out while playing. */
  onClipTrimEnd?: () => void;
  onDecodeError?: (message: string) => void;
  transport?: Partial<Omit<TransportBarProps, "onScrub">>;
  a1Solo?: boolean;
  a1Context?: {
    clip: A1TimelineClip;
    sourceTime: number;
  } | null;
  sequenceWidth?: number;
  sequenceHeight?: number;
  programFit?: ProgramMonitorFit;
  showSafeMargins?: boolean;
};

export function ProgramMonitor({
  isActive = true,
  onActivate,
  context,
  overlayContext = null,
  transitionBlend = null,
  isPlaying,
  playbackRate = 1,
  playhead,
  duration,
  onTogglePlay,
  onScrub,
  onProgramAdvance,
  onClipTrimEnd,
  onDecodeError,
  transport,
  a1Solo = false,
  a1Context = null,
  sequenceWidth = 1920,
  sequenceHeight = 1080,
  programFit = "fit",
  showSafeMargins = false,
}: ProgramMonitorProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const outgoingVideoRef = useRef<HTMLVideoElement>(null);
  const incomingVideoRef = useRef<HTMLVideoElement>(null);
  const overlayVideoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [frameWidth, setFrameWidth] = useState(0);
  const a1AudioRef = useRef<HTMLAudioElement>(null);
  const lastClipId = useRef<string | null>(null);
  const trimEndFiredForClip = useRef<string | null>(null);
  const playheadRef = useRef(playhead);
  const onProgramAdvanceRef = useRef(onProgramAdvance);
  const onClipTrimEndRef = useRef(onClipTrimEnd);
  const transitionBlendRef = useRef(transitionBlend);

  playheadRef.current = playhead;
  transitionBlendRef.current = transitionBlend;
  onProgramAdvanceRef.current = onProgramAdvance;
  onClipTrimEndRef.current = onClipTrimEnd;

  useEffect(() => {
    trimEndFiredForClip.current = null;
  }, [context?.clip.id, transitionBlend?.transition.id]);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const measure = () => setFrameWidth(el.clientWidth);
    measure();
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    return () => ro.disconnect();
  }, [
    sequenceWidth,
    sequenceHeight,
    context?.clip.id,
    overlayContext?.clip.id,
    transitionBlend?.outgoing.clip.id,
    transitionBlend?.incoming.clip.id,
  ]);


  const syncProgramVideo = (
    video: HTMLVideoElement | null,
    clip: TimelineClip,
    sourceTime: number,
  ) => {
    if (!video) return;
    const src = mediaSrc(clip.sourcePath);
    if (!src) {
      video.removeAttribute("src");
      video.removeAttribute("data-src");
      return;
    }
    if (video.getAttribute("data-src") !== src) {
      video.setAttribute("data-src", src);
      video.src = src;
    }
    if (Math.abs(video.currentTime - sourceTime) > 0.15) {
      video.currentTime = sourceTime;
    }
    video.playbackRate = Math.max(0.1, Math.abs(playbackRate));
    if (isPlaying && playbackRate > 0) {
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  };

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !context || !isTimelineClip(context.clip)) return;
    const mediaClip = context.clip;

    const onError = () => {
      const showPath = import.meta.env.VITE_CLIPCRAFT_SHOW_DECODE_PATH === "true";
      const msg = showPath
        ? `Could not decode video at ${mediaClip.sourcePath}.`
        : `Could not decode "${mediaClip.label}". The file may be corrupt or use an unsupported codec.`;
      onDecodeError?.(msg);
    };

    video.addEventListener("error", onError);
    return () => video.removeEventListener("error", onError);
  }, [context, onDecodeError]);

  useEffect(() => {
    if (!transitionBlend) return;
    const out = outgoingVideoRef.current;
    const inc = incomingVideoRef.current;
    syncProgramVideo(out, transitionBlend.outgoing.clip, transitionBlend.outgoing.sourceTime);
    syncProgramVideo(inc, transitionBlend.incoming.clip, transitionBlend.incoming.sourceTime);
    if (out) {
      out.volume = a1Solo ? 0 : effectiveClipVolume(transitionBlend.outgoing.clip);
      out.muted = a1Solo || (transitionBlend.outgoing.clip.audioMuted ?? false);
    }
    if (inc) {
      inc.volume = 0;
      inc.muted = true;
    }
  }, [transitionBlend, isPlaying, playbackRate, a1Solo]);

  useEffect(() => {
    if (transitionBlend) return;
    const video = videoRef.current;
    if (!video || !context || isTextClip(context.clip)) return;

    const src = mediaSrc(context.clip.sourcePath);
    if (!src) {
      video.removeAttribute("src");
      video.removeAttribute("data-src");
      return;
    }
    if (video.getAttribute("data-src") !== src) {
      video.setAttribute("data-src", src);
      video.src = src;
      lastClipId.current = context.clip.id;
    } else if (lastClipId.current !== context.clip.id) {
      lastClipId.current = context.clip.id;
    }

    const target = context.sourceTime;
    if (Math.abs(video.currentTime - target) > 0.15) {
      video.currentTime = target;
    }

    video.playbackRate = Math.max(0.1, Math.abs(playbackRate));

    video.volume = a1Solo ? 0 : effectiveClipVolume(context.clip);
    video.muted = a1Solo || (context.clip.audioMuted ?? false);

    if (isPlaying && playbackRate > 0) {
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  }, [context, isPlaying, playbackRate, a1Solo, transitionBlend]);

  useEffect(() => {
    const video = overlayVideoRef.current;
    if (!video) return;
    if (!overlayContext || isTextClip(overlayContext.clip)) {
      video.pause();
      video.removeAttribute("src");
      return;
    }
    const src = mediaSrc(overlayContext.clip.sourcePath);
    if (!src) return;
    if (video.getAttribute("data-src") !== src) {
      video.setAttribute("data-src", src);
      video.src = src;
    }
    const target = overlayContext.sourceTime;
    if (Math.abs(video.currentTime - target) > 0.15) {
      video.currentTime = target;
    }
    video.playbackRate = Math.max(0.1, Math.abs(playbackRate));
    video.volume = 0;
    video.muted = true;
    if (isPlaying && playbackRate > 0) {
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  }, [overlayContext, isPlaying, playbackRate]);

  useEffect(() => {
    const audio = a1AudioRef.current;
    if (!audio) return;
    if (!a1Solo || !a1Context) {
      audio.pause();
      audio.removeAttribute("src");
      return;
    }
    const src = mediaSrc(a1Context.clip.sourcePath);
    if (!src) return;
    if (audio.getAttribute("data-src") !== src) {
      audio.setAttribute("data-src", src);
      audio.src = src;
    }
    const target = a1Context.sourceTime;
    if (Math.abs(audio.currentTime - target) > 0.12) {
      audio.currentTime = target;
    }
    audio.volume = effectiveClipVolume(a1Context.clip);
    audio.muted = a1Context.clip.audioMuted ?? false;
    audio.playbackRate = Math.max(0.1, Math.abs(playbackRate));
    if (isPlaying && playbackRate > 0) {
      void audio.play().catch(() => undefined);
    } else {
      audio.pause();
    }
  }, [a1Solo, a1Context, isPlaying, playbackRate]);

  const meterKey = a1Solo
    ? a1Context?.clip.id ?? "a1"
    : context?.clip.id ?? "program";
  const [meterMedia, setMeterMedia] = useState<HTMLMediaElement | null>(null);
  useEffect(() => {
    if (!isPlaying || !context) {
      setMeterMedia(null);
      return;
    }
    setMeterMedia(
      a1Solo && a1Context
        ? a1AudioRef.current
        : transitionBlend
          ? outgoingVideoRef.current
          : videoRef.current,
    );
  }, [isPlaying, a1Solo, a1Context, context, meterKey, transitionBlend]);
  const peakLevels = useStereoPeakMeter(meterMedia, !!(context && isPlaying), meterKey);

  useEffect(() => {
    if (!isPlaying || playbackRate <= 0) return;

    let raf = 0;
    let lastNow = performance.now();
    let endFired = false;
    const loop = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;
      const currentBlend = transitionBlendRef.current;
      const driveVideo = currentBlend ? outgoingVideoRef.current : videoRef.current;
      const driveActive = currentBlend
        ? {
            clip: currentBlend.outgoing.clip,
            timelineOffset: currentBlend.outgoing.timelineOffset,
            sourceTime: currentBlend.outgoing.sourceTime,
          }
        : context;

      const mediaLive =
        !!driveVideo &&
        !!driveActive &&
        !isTextClip(driveActive.clip) &&
        driveVideo.error == null &&
        driveVideo.readyState >= 2 &&
        !driveVideo.paused &&
        !driveVideo.ended;

      if (driveActive && !mediaLive) {
        const next = playheadRef.current + dt * playbackRate;
        if (next >= duration - 1e-3) {
          onProgramAdvanceRef.current?.(duration);
          if (!endFired) {
            endFired = true;
            onTogglePlay();
          }
        } else {
          endFired = false;
          onProgramAdvanceRef.current?.(next);
        }
        raf = requestAnimationFrame(loop);
        return;
      }

      if (!driveVideo || !driveActive || isTextClip(driveActive.clip)) {
        raf = requestAnimationFrame(loop);
        return;
      }

      const { clip, timelineOffset } = driveActive;
      const trimEnd = clip.trimOut;
      const localFromVideo = driveVideo.currentTime - clip.trimIn;
      const globalFromVideo = timelineOffset + localFromVideo;
      const inOverlap = currentBlend != null && currentBlend.progress < 0.98;

      if (!inOverlap && driveVideo.currentTime >= trimEnd - 0.04) {
        if (trimEndFiredForClip.current !== clip.id) {
          trimEndFiredForClip.current = clip.id;
          onClipTrimEndRef.current?.();
        }
      } else if (
        onProgramAdvanceRef.current &&
        Math.abs(globalFromVideo - playheadRef.current) > 0.12
      ) {
        onProgramAdvanceRef.current(Math.max(timelineOffset, globalFromVideo));
      } else if (Math.abs(driveVideo.currentTime - driveActive.sourceTime) > 0.12) {
        driveVideo.currentTime = Math.min(driveActive.sourceTime, trimEnd - 0.02);
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, context, playbackRate, transitionBlend, duration, onTogglePlay]);

  const hasPicture =
    transitionBlend != null || context != null || overlayContext != null;
  /** Scrub/play work on the whole sequence timeline, including gaps between clips. */
  const transportDisabled = duration <= 0;
  const contextTextClip =
    context && isTextClip(context.clip) ? context.clip : null;
  const overlayTextClip =
    overlayContext && isTextClip(overlayContext.clip) ? overlayContext.clip : null;
  const displayScale = frameWidth > 0 ? frameWidth / sequenceWidth : 1;
  const blendOutgoingLayer = transitionBlend
    ? programClipLayer(transitionBlend.outgoing.clip, programFit, displayScale)
    : null;
  const blendIncomingLayer = transitionBlend
    ? programClipLayer(transitionBlend.incoming.clip, programFit, displayScale)
    : null;
  const transitionType = transitionBlend?.transition.type ?? "crossDissolve";
  const transitionProgress = transitionBlend?.progress ?? 0;
  const showApproxBadge =
    transitionBlend != null && transitionPreviewShowsApproximateBadge(transitionType);
  const baseLayer =
    !transitionBlend && context && isTimelineClip(context.clip)
      ? programClipLayer(context.clip, programFit, displayScale)
      : null;
  const overlayLayer =
    overlayContext && isTimelineClip(overlayContext.clip)
      ? programClipLayer(overlayContext.clip, programFit, displayScale)
      : null;
  const { title: titleSafe, action: actionSafe } = safeMarginPercents();

  return (
    <section
      className={`program-monitor monitor-panel ${isActive ? "monitor-panel--active" : ""}`}
      aria-label="Program monitor"
      onPointerDown={onActivate}
    >
      <header className="monitor-panel__header">
        <span className="monitor-panel__title">Program</span>
        {context ? <PeakMeter levels={peakLevels} className="program-monitor__meter" /> : null}
      </header>
      <audio ref={a1AudioRef} className="program-monitor__a1-audio" aria-hidden />
      <div className="program-monitor__stage monitor-panel__stage">
        {hasPicture ? (
          <div
            ref={frameRef}
            className="program-monitor__frame"
            style={{ aspectRatio: `${sequenceWidth} / ${sequenceHeight}` }}
          >
            <div className="program-monitor__composition">
              {transitionBlend && blendOutgoingLayer && blendIncomingLayer ? (
                <>
                  <ProgramClipLayerView
                    videoRef={outgoingVideoRef}
                    layer={blendOutgoingLayer}
                    overlay={false}
                    programFit={programFit}
                    roleClass="program-monitor__clip-layer--transition-outgoing"
                    transitionStyle={transitionLayerStyles(
                      "outgoing",
                      transitionType,
                      transitionProgress,
                    )}
                  />
                  <ProgramClipLayerView
                    videoRef={incomingVideoRef}
                    layer={blendIncomingLayer}
                    overlay
                    programFit={programFit}
                    roleClass="program-monitor__clip-layer--transition-incoming"
                    transitionStyle={transitionLayerStyles(
                      "incoming",
                      transitionType,
                      transitionProgress,
                    )}
                  />
                </>
              ) : contextTextClip ? (
                <div
                  className="program-monitor__text-overlay program-monitor__text-overlay--base"
                  style={{
                    fontSize: `${Math.max(12, contextTextClip.style.fontSize * 0.35)}px`,
                    color: contextTextClip.style.color,
                    textAlign: contextTextClip.style.alignment,
                  }}
                >
                  {contextTextClip.style.text}
                </div>
              ) : context && baseLayer ? (
                <ProgramClipLayerView
                  videoRef={videoRef}
                  layer={baseLayer}
                  overlay={false}
                  programFit={programFit}
                />
              ) : (
                <div className="program-monitor__video program-monitor__video--letterbox" aria-hidden />
              )}
              {overlayTextClip ? (
                <div
                  className="program-monitor__text-overlay"
                  style={{
                    fontSize: `${Math.max(12, overlayTextClip.style.fontSize * 0.35)}px`,
                    color: overlayTextClip.style.color,
                    textAlign: overlayTextClip.style.alignment,
                  }}
                >
                  {overlayTextClip.style.text}
                </div>
              ) : overlayContext && overlayLayer ? (
                <ProgramClipLayerView
                  videoRef={overlayVideoRef}
                  layer={overlayLayer}
                  overlay
                  programFit={programFit}
                />
              ) : null}
            </div>
            {showApproxBadge ? (
              <span
                className="program-monitor__preview-badge"
                title="Export uses FFmpeg xfade; program monitor uses CSS overlap."
              >
                Preview approximate
              </span>
            ) : null}
            {showSafeMargins ? (
              <div className="program-monitor__safe-margins" aria-hidden>
                <span
                  className="program-monitor__safe program-monitor__safe--title"
                  style={{ inset: `${(100 - titleSafe) / 2}%` }}
                />
                <span
                  className="program-monitor__safe program-monitor__safe--action"
                  style={{ inset: `${(100 - actionSafe) / 2}%` }}
                />
              </div>
            ) : null}
          </div>
        ) : (
          <div className="program-monitor__empty">
            <div className="program-monitor__empty-frame" aria-hidden />
            <p className="muted">Import a video to preview in the program monitor.</p>
          </div>
        )}
      </div>
      <TransportBar
        playhead={playhead}
        duration={duration}
        isPlaying={isPlaying}
        disabled={transportDisabled}
        onTogglePlay={onTogglePlay}
        onScrub={onScrub}
        {...transport}
      />
    </section>
  );
}

function ProgramClipLayerView({
  videoRef,
  layer,
  overlay,
  programFit,
  roleClass = "",
  transitionStyle,
}: {
  videoRef: RefObject<HTMLVideoElement | null>;
  layer: ReturnType<typeof programClipLayer>;
  overlay: boolean;
  programFit: ProgramMonitorFit;
  roleClass?: string;
  transitionStyle?: CSSProperties;
}) {
  const filterParts = [layer.videoStyle?.filter, transitionStyle?.filter].filter(
    (f): f is string => typeof f === "string" && f.length > 0,
  );
  const videoStyle: CSSProperties = {
    ...layer.videoStyle,
    ...transitionStyle,
    ...(filterParts.length ? { filter: filterParts.join(" ") } : {}),
  };
  const video = (
    <video
      ref={videoRef}
      className={`${layer.videoClass}${overlay ? " program-monitor__video--overlay" : ""} program-monitor__video--${programFit}`}
      playsInline
      style={Object.keys(videoStyle).length ? videoStyle : undefined}
    />
  );
  return (
    <div
      className={`${layer.layerClass}${overlay ? " program-monitor__clip-layer--overlay" : ""}${roleClass ? ` ${roleClass}` : ""}`}
      style={layer.layerStyle}
    >
      {layer.innerStyle ? (
        <div className="program-monitor__clip-inner" style={layer.innerStyle}>
          {video}
        </div>
      ) : (
        video
      )}
      {layer.vignetteStyle ? (
        <div
          className="program-monitor__clip-vignette"
          style={layer.vignetteStyle}
          aria-hidden
        />
      ) : null}
    </div>
  );
}