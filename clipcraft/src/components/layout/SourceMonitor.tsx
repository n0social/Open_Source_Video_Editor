import { useEffect, useRef } from "react";
import { mediaSrc } from "../../lib/tauri";
import { formatTime } from "../../lib/time";
import type { MediaAsset, SourceIoMarks } from "../../types";
import { TransportBar } from "./TransportBar";

export type SourceMonitorProps = {
  asset: MediaAsset | null;
  playhead: number;
  duration: number;
  isPlaying: boolean;
  playbackRate?: number;
  marks: SourceIoMarks;
  isActive: boolean;
  onActivate?: () => void;
  onTogglePlay?: () => void;
  onScrub?: (t: number) => void;
  onPlaybackEnd?: () => void;
  onDecodeError?: (message: string) => void;
};

export function SourceMonitor({
  asset,
  playhead,
  duration,
  isPlaying,
  playbackRate = 1,
  marks,
  isActive,
  onActivate,
  onTogglePlay,
  onScrub,
  onPlaybackEnd,
  onDecodeError,
}: SourceMonitorProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastAssetId = useRef<string | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !asset?.hasVideo) return;
    const onError = () => {
      const showPath = import.meta.env.VITE_CLIPCRAFT_SHOW_DECODE_PATH === "true";
      const msg = showPath
        ? `Could not decode video at ${asset.path}.`
        : `Could not decode "${asset.name}". The file may be corrupt or use an unsupported codec.`;
      onDecodeError?.(msg);
    };
    video.addEventListener("error", onError);
    return () => video.removeEventListener("error", onError);
  }, [asset, onDecodeError]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !asset?.hasVideo) return;
    const src = mediaSrc(asset.path);
    if (!src) {
      video.removeAttribute("src");
      video.removeAttribute("data-src");
      return;
    }
    if (video.getAttribute("data-src") !== src) {
      video.setAttribute("data-src", src);
      video.src = src;
      lastAssetId.current = asset.id;
    } else if (lastAssetId.current !== asset.id) {
      lastAssetId.current = asset.id;
    }
    if (Math.abs(video.currentTime - playhead) > 0.15) {
      video.currentTime = playhead;
    }
    video.playbackRate = Math.max(0.1, Math.abs(playbackRate));

    if (isPlaying && playbackRate > 0) {
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  }, [asset, isPlaying, playbackRate, playhead]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !asset?.hasVideo) return;
    const onTimeUpdate = () => {
      const t = video.currentTime;
      if (Math.abs(t - playhead) > 0.08) onScrub?.(t);
    };
    const onEnded = () => {
      onScrub?.(duration);
      onPlaybackEnd?.();
    };
    video.addEventListener("timeupdate", onTimeUpdate);
    video.addEventListener("ended", onEnded);
    return () => {
      video.removeEventListener("timeupdate", onTimeUpdate);
      video.removeEventListener("ended", onEnded);
    };
  }, [asset?.hasVideo, duration, onPlaybackEnd, onScrub, playhead]);

  const markedDuration =
    marks.markIn != null && marks.markOut != null && marks.markOut > marks.markIn
      ? marks.markOut - marks.markIn
      : null;

  return (
    <section
      className={`source-monitor monitor-panel ${isActive ? "monitor-panel--active" : ""}`}
      aria-label="Source monitor"
      onPointerDown={onActivate}
    >
      <header className="monitor-panel__header">
        <span className="monitor-panel__title">Source</span>
        {asset && (
          <span className="monitor-panel__subtitle muted small">
            {asset.name}
            {asset.sourceFps != null ? ` · ${asset.sourceFps.toFixed(2)} fps` : ""}
            {asset.rotationDeg != null && asset.rotationDeg !== 0
              ? ` · ${asset.rotationDeg}° rotation (metadata)`
              : ""}
          </span>
        )}
      </header>
      <div className="source-monitor__stage monitor-panel__stage">
        {asset?.hasVideo ? (
          <video ref={videoRef} className="source-monitor__video" playsInline />
        ) : asset ? (
          <div className="source-monitor__empty">
            <p className="muted small">Audio-only — drag to A1 on the timeline or import to place on the audio track.</p>
          </div>
        ) : (
          <div className="source-monitor__empty">
            <div className="program-monitor__empty-frame" aria-hidden />
            <p className="muted small">Click or double-click a bin clip to load the source monitor.</p>
          </div>
        )}
      </div>
      <div className="source-io-bar" aria-label="Source in and out marks">
        <div className="source-io-bar__marks">
          <span>
            In <strong>{marks.markIn != null ? formatTime(marks.markIn) : "—"}</strong>
          </span>
          <span>
            Out <strong>{marks.markOut != null ? formatTime(marks.markOut) : "—"}</strong>
          </span>
          <span className="muted">
            Marked <strong>{markedDuration != null ? formatTime(markedDuration) : "—"}</strong>
          </span>
        </div>
        <p className="source-io-bar__hint muted small">
          <kbd>I</kbd> / <kbd>O</kbd> marks · <kbd>,</kbd> insert · <kbd>.</kbd> overwrite ·{" "}
          <kbd>Shift</kbd>+<kbd>.</kbd> ripple · <kbd>&apos;</kbd> place on top (V2)
        </p>
        <p className="source-io-bar__hint muted small">
          <kbd>Shift</kbd>+<kbd>R</kbd> replace selected clip · right-click clip → Replace
        </p>
      </div>
      <TransportBar
        playhead={playhead}
        duration={duration}
        isPlaying={isPlaying}
        disabled={!asset || duration <= 0}
        onTogglePlay={onTogglePlay}
        onScrub={onScrub}
        onSkipBack={() => onScrub?.(0)}
        onSkipForward={() => onScrub?.(duration)}
        onRewind={() => onScrub?.(Math.max(0, playhead - 5))}
        onFastForward={() => onScrub?.(Math.min(duration, playhead + 5))}
      />
    </section>
  );
}
