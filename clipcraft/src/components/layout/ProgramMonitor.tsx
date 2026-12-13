import { useEffect, useRef } from "react";
import { mediaSrc } from "../../lib/tauri";
import type { TimelineClip } from "../../types";
import { TransportBar, type TransportBarProps } from "./TransportBar";

export type ProgramMonitorProps = {
  context: {
    clip: TimelineClip;
    sourceTime: number;
  } | null;
  isPlaying: boolean;
  playhead: number;
  duration: number;
  onTogglePlay: () => void;
  onScrub?: (t: number) => void;
  transport?: Partial<Omit<TransportBarProps, "onScrub">>;
};

export function ProgramMonitor({
  context,
  isPlaying,
  playhead,
  duration,
  onTogglePlay,
  onScrub,
  transport,
}: ProgramMonitorProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastClipId = useRef<string | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !context) return;

    const src = mediaSrc(context.clip.sourcePath);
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

    if (isPlaying) {
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  }, [context, isPlaying]);

  useEffect(() => {
    if (!isPlaying || !context) return;
    const video = videoRef.current;
    if (!video) return;

    let raf = 0;
    const loop = () => {
      const trimEnd = context.clip.trimOut;
      if (video.currentTime >= trimEnd - 0.05) {
        video.pause();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, context]);

  const transportDisabled = !context || duration <= 0;

  return (
    <section className="program-monitor" aria-label="Program monitor">
      <div className="program-monitor__stage">
        {context ? (
          <video ref={videoRef} className="program-monitor__video" playsInline />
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