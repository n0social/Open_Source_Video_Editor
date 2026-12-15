import { formatTime } from "../../lib/time";

export type StatusBarProps = {
  playhead?: number;
  ffmpegLabel?: string;
  exportStatus?: string | null;
  banner?: string | null;
  appVersionLabel?: string;
};

export function StatusBar({
  playhead = 0,
  ffmpegLabel = "",
  exportStatus,
  banner,
  appVersionLabel,
}: StatusBarProps) {
  return (
    <footer className="status-bar" role="contentinfo">
      {appVersionLabel ? (
        <span className="status-bar__version" title="RenderEdit Studio version">
          {appVersionLabel}
        </span>
      ) : null}
      <span className="status-bar__timecode" title="Playhead">
        TC {formatTime(playhead)}
      </span>
      {exportStatus && <span className="status-bar__export">{exportStatus}</span>}
      {banner && <span className="status-bar__message">{banner}</span>}
      <span className="status-bar__ffmpeg" title={ffmpegLabel}>
        {ffmpegLabel || "FFmpeg: checking…"}
      </span>
    </footer>
  );
}