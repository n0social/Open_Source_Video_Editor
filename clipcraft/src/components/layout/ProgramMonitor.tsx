import { useEffect, useRef } from "react";
import { clipColorCssFilter } from "../../lib/clipColorPreview";
import { mediaSrc } from "../../lib/tauri";
import type { TimelineClip } from "../../types";
import { TransportBar, type TransportBarProps } from "./TransportBar";

export type ProgramMonitorProps = {
  isActive?: boolean;
  onActivate?: () => void;
  context: {
    clip: TimelineClip;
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
};

export function ProgramMonitor({
  isActive = true,
  onActivate,
  context,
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
}: ProgramMonitorProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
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
    if (!video || !context) return;

    const onError = () => {
      const showPath = import.meta.env.VITE_CLIPCRAFT_SHOW_DECODE_PATH === "true";
      const msg = showPath
        ? `Could not decode video at ${context.clip.sourcePath}.`
        : `Could not decode "${context.clip.label}". The file may be corrupt or use an unsupported codec.`;
      onDecodeError?.(msg);
    };

    video.addEventListener("error", onError);
    return () => video.removeEventListener("error", onError);
  }, [context, onDecodeError]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !context) return;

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

    if (isPlaying && playbackRate > 0) {
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  }, [context, isPlaying, playbackRate]);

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

  const transportDisabled = !context || duration <= 0;
  const colorFilter = context ? clipColorCssFilter(context.clip.color) : undefined;

  return (
    <section
      className={`program-monitor monitor-panel ${isActive ? "monitor-panel--active" : ""}`}
      aria-label="Program monitor"
      onPointerDown={onActivate}
    >
      <header className="monitor-panel__header">
        <span className="monitor-panel__title">Program</span>
      </header>
      <div className="program-monitor__stage monitor-panel__stage">
        {context ? (
          <video
            ref={videoRef}
            className="program-monitor__video"
            playsInline
            style={colorFilter ? { filter: colorFilter } : undefined}
          />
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