import { useEffect, useRef, useState } from "react";
import { effectiveClipVolume } from "../../lib/audioLevels";
import { withClipVideoDefaults } from "../../clip-schema";
import { clipColorCssFilter } from "../../lib/clipColorPreview";
import { clipTransformPreviewStyle } from "../../lib/clipTransformPreview";
import type { ProgramMonitorFit } from "../../lib/sequenceSettings";
import { safeMarginPercents } from "../../lib/sequenceSettings";
import { useStereoPeakMeter } from "../../hooks/useStereoPeakMeter";
import { mediaSrc } from "../../lib/tauri";
import { isTextClip, isTimelineClip } from "../../lib/timelineTrack";
import type { A1TimelineClip, TextTimelineClip, TimelineClip } from "../../types";
import { PeakMeter } from "./PeakMeter";
import { TransportBar, type TransportBarProps } from "./TransportBar";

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
  const overlayVideoRef = useRef<HTMLVideoElement>(null);
  const a1AudioRef = useRef<HTMLAudioElement>(null);
  const lastClipId = useRef<string | null>(null);
  const trimEndFiredForClip = useRef<string | null>(null);
  const playheadRef = useRef(playhead);
  const onProgramAdvanceRef = useRef(onProgramAdvance);
  const onClipTrimEndRef = useRef(onClipTrimEnd);

  playheadRef.current = playhead;
  onProgramAdvanceRef.current = onProgramAdvance;
  onClipTrimEndRef.current = onClipTrimEnd;

  useEffect(() => {
    trimEndFiredForClip.current = null;
  }, [context?.clip.id]);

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
  }, [context, isPlaying, playbackRate, a1Solo]);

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
    setMeterMedia(a1Solo && a1Context ? a1AudioRef.current : videoRef.current);
  }, [isPlaying, a1Solo, a1Context, context, meterKey]);
  const peakLevels = useStereoPeakMeter(meterMedia, !!(context && isPlaying), meterKey);

  useEffect(() => {
    if (!isPlaying || !context || playbackRate <= 0) return;
    const video = videoRef.current;
    if (!video) return;

    let raf = 0;
    const loop = () => {
      const active = context;
      if (!active) return;
      const { clip, timelineOffset } = active;
      const trimEnd = clip.trimOut;
      const localFromVideo = video.currentTime - clip.trimIn;
      const globalFromVideo = timelineOffset + localFromVideo;

      if (video.currentTime >= trimEnd - 0.04) {
        if (trimEndFiredForClip.current !== clip.id) {
          trimEndFiredForClip.current = clip.id;
          onClipTrimEndRef.current?.();
        }
      } else if (
        onProgramAdvanceRef.current &&
        Math.abs(globalFromVideo - playheadRef.current) > 0.12
      ) {
        onProgramAdvanceRef.current(Math.max(timelineOffset, globalFromVideo));
      } else if (Math.abs(video.currentTime - active.sourceTime) > 0.12) {
        video.currentTime = Math.min(active.sourceTime, trimEnd - 0.02);
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, context, playbackRate]);

  const hasPicture = context != null || overlayContext != null;
  /** Scrub/play work on the whole sequence timeline, including gaps between clips. */
  const transportDisabled = duration <= 0;
  const contextTextClip =
    context && isTextClip(context.clip) ? context.clip : null;
  const clipVideo =
    context && isTimelineClip(context.clip) ? withClipVideoDefaults(context.clip) : null;
  const overlayTextClip =
    overlayContext && isTextClip(overlayContext.clip) ? overlayContext.clip : null;
  const overlayClipVideo =
    overlayContext && isTimelineClip(overlayContext.clip)
      ? withClipVideoDefaults(overlayContext.clip)
      : null;
  const colorFilter =
    context && isTimelineClip(context.clip)
      ? clipColorCssFilter(context.clip.color)
      : undefined;
  const overlayColorFilter =
    overlayContext && isTimelineClip(overlayContext.clip)
      ? clipColorCssFilter(overlayContext.clip.color)
      : undefined;
  const transformStyle = clipVideo
    ? clipTransformPreviewStyle(clipVideo.transform, clipVideo.video)
    : undefined;
  const overlayTransformStyle = overlayClipVideo
    ? clipTransformPreviewStyle(overlayClipVideo.transform, overlayClipVideo.video)
    : undefined;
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
            className="program-monitor__frame"
            style={{ aspectRatio: `${sequenceWidth} / ${sequenceHeight}` }}
          >
            <div className="program-monitor__composition">
              {contextTextClip ? (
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
              ) : context ? (
                <video
                  ref={videoRef}
                  className={`program-monitor__video program-monitor__video--${programFit}`}
                  playsInline
                  style={{
                    ...transformStyle,
                    ...(colorFilter ? { filter: colorFilter } : {}),
                  }}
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
              ) : overlayContext ? (
                <video
                  ref={overlayVideoRef}
                  className={`program-monitor__video program-monitor__video--overlay program-monitor__video--${programFit}`}
                  playsInline
                  style={{
                    ...overlayTransformStyle,
                    ...(overlayColorFilter ? { filter: overlayColorFilter } : {}),
                  }}
                />
              ) : null}
            </div>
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