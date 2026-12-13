import { formatTime } from "../../lib/time";

export type TransportBarProps = {
  playhead: number;
  duration: number;
  isPlaying: boolean;
  disabled?: boolean;
  onTogglePlay?: () => void;
  onSkipBack?: () => void;
  onSkipForward?: () => void;
  onRewind?: () => void;
  onFastForward?: () => void;
  onScrub?: (t: number) => void;
};

export function TransportBar({
  playhead,
  duration,
  isPlaying,
  disabled = false,
  onTogglePlay,
  onSkipBack,
  onSkipForward,
  onRewind,
  onFastForward,
  onScrub,
}: TransportBarProps) {
  return (
    <div className="transport-bar">
      <div className="transport-bar__time">
        <span className="transport-bar__current">{formatTime(playhead)}</span>
        <span className="transport-bar__sep"> / </span>
        <span className="transport-bar__duration">{formatTime(duration)}</span>
      </div>
      <div className="transport-bar__center">
        {onScrub && (
          <input
            type="range"
            className="transport-bar__scrubber"
            min={0}
            max={Math.max(duration, 0.01)}
            step={0.01}
            value={playhead}
            disabled={disabled}
            onChange={(e) => onScrub(parseFloat(e.target.value))}
            aria-label="Scrub playhead"
          />
        )}
        <div className="transport-bar__controls">
          <button
            type="button"
            className="btn btn--transport"
            aria-label="Skip to start"
            disabled={disabled}
            onClick={onSkipBack}
          >
            ⏮
          </button>
          <button
            type="button"
            className="btn btn--transport"
            aria-label="Rewind"
            disabled={disabled}
            onClick={onRewind}
          >
            ◀◀
          </button>
          <button
            type="button"
            className="btn btn--transport btn--play"
            aria-label={isPlaying ? "Pause" : "Play"}
            disabled={disabled}
            onClick={onTogglePlay}
          >
            {isPlaying ? "❚❚" : "▶"}
          </button>
          <button
            type="button"
            className="btn btn--transport"
            aria-label="Fast forward"
            disabled={disabled}
            onClick={onFastForward}
          >
            ▶▶
          </button>
          <button
            type="button"
            className="btn btn--transport"
            aria-label="Skip to end"
            disabled={disabled}
            onClick={onSkipForward}
          >
            ⏭
          </button>
        </div>
      </div>
      <div className="transport-bar__display">
        <button type="button" className="btn btn--fit" disabled={disabled}>
          Fit ▾
        </button>
        <button type="button" className="btn btn--icon btn--ghost" aria-label="Layout" disabled>
          ⊞
        </button>
        <button
          type="button"
          className="btn btn--icon btn--ghost"
          aria-label="Theater mode"
          disabled
        >
          ⧉
        </button>
      </div>
    </div>
  );
}