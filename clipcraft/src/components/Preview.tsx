/** @deprecated Use `components/layout/ProgramMonitor` — kept for reference during shell migration. */
import { useEffect, useRef } from "react";
import { mediaSrc } from "../lib/tauri";
import { formatTime } from "../lib/time";
import type { TimelineClip } from "../types";

type Props = {
  context: {
    clip: TimelineClip;
    sourceTime: number;
  } | null;
  isPlaying: boolean;
  playhead: number;
  duration: number;
  onTogglePlay: () => void;
  onScrub: (t: number) => void;
};

export function Preview({
  context,
  isPlaying,
  playhead,
  duration,
  onTogglePlay,
  onScrub,
}: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastClipId = useRef<string | null>(null);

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

  return (
    <section className="preview-panel">
      <div className="preview-stage">
        {context ? (
          <video ref={videoRef} className="preview-video" playsInline />
        ) : (
          <div className="preview-empty">
            <p>Import a video to get started.</p>
            <p className="muted">No uploads, ads, or watermarks — everything stays on your machine.</p>
          </div>
        )}
      </div>
      <div className="transport">
        <button
          type="button"
          className="btn icon"
          onClick={onTogglePlay}
          disabled={!context || duration <= 0}
          aria-label={isPlaying ? "Pause" : "Play"}
        >
          {isPlaying ? "❚❚" : "▶"}
        </button>
        <input
          type="range"
          min={0}
          max={Math.max(duration, 0.01)}
          step={0.01}
          value={playhead}
          onChange={(e) => onScrub(parseFloat(e.target.value))}
          className="scrubber"
          disabled={duration <= 0}
        />
        <span className="time-readout">
          {formatTime(playhead)} / {formatTime(duration)}
        </span>
      </div>
    </section>
  );
}