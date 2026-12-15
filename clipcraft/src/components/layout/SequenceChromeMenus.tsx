import { useId, useState } from "react";
import type { OseprojSequence } from "../../oseproj";
import {
  SEQUENCE_ASPECT_PRESETS,
  type ProgramMonitorFit,
  sequencePresetLabel,
} from "../../lib/sequenceSettings";

type Props = {
  sequence: OseprojSequence;
  onSequenceChange: (next: OseprojSequence) => void;
};

export function SequenceChromeMenus({ sequence, onSequenceChange }: Props) {
  const aspectId = useId();
  const fitId = useId();
  const [aspectOpen, setAspectOpen] = useState(false);
  const [fitOpen, setFitOpen] = useState(false);

  const setFit = (programFit: ProgramMonitorFit) => {
    onSequenceChange({ ...sequence, programFit });
    setFitOpen(false);
  };

  const applyPreset = (preset: (typeof SEQUENCE_ASPECT_PRESETS)[number]) => {
    onSequenceChange({
      ...sequence,
      width: preset.width,
      height: preset.height,
      fps: preset.fps,
    });
    setAspectOpen(false);
  };

  const fitLabel = (sequence.programFit ?? "fit") === "full" ? "Full" : "Fit";

  return (
    <div className="timeline-chrome__options">
      <div className="timeline-chrome__menu">
        <button
          type="button"
          className="btn btn--compact"
          aria-expanded={aspectOpen}
          aria-haspopup="listbox"
          aria-controls={aspectId}
          onClick={() => setAspectOpen((o) => !o)}
        >
          {sequencePresetLabel(sequence)} ▾
        </button>
        {aspectOpen ? (
          <ul id={aspectId} className="timeline-chrome__menu-list" role="listbox">
            {SEQUENCE_ASPECT_PRESETS.map((preset) => (
              <li key={preset.id} role="option">
                <button
                  type="button"
                  className="timeline-chrome__menu-item"
                  onClick={() => applyPreset(preset)}
                >
                  {preset.label} @ {preset.fps} fps
                </button>
              </li>
            ))}
            <li role="separator" className="timeline-chrome__menu-divider" />
            <li className="timeline-chrome__menu-meta muted small">
              Current: {sequence.width}×{sequence.height} · {sequence.fps} fps
            </li>
          </ul>
        ) : null}
      </div>
      <div className="timeline-chrome__menu">
        <button
          type="button"
          className="btn btn--compact"
          aria-expanded={fitOpen}
          aria-haspopup="listbox"
          aria-controls={fitId}
          onClick={() => setFitOpen((o) => !o)}
        >
          {fitLabel} ▾
        </button>
        {fitOpen ? (
          <ul id={fitId} className="timeline-chrome__menu-list" role="listbox">
            <li role="option">
              <button type="button" className="timeline-chrome__menu-item" onClick={() => setFit("fit")}>
                Fit — letterbox in monitor
              </button>
            </li>
            <li role="option">
              <button type="button" className="timeline-chrome__menu-item" onClick={() => setFit("full")}>
                Full — fill monitor frame
              </button>
            </li>
            <li role="separator" className="timeline-chrome__menu-divider" />
            <li role="option">
              <button
                type="button"
                className="timeline-chrome__menu-item"
                onClick={() => {
                  onSequenceChange({
                    ...sequence,
                    showSafeMargins: !sequence.showSafeMargins,
                  });
                  setFitOpen(false);
                }}
              >
                {sequence.showSafeMargins ? "Hide" : "Show"} safe margins
              </button>
            </li>
          </ul>
        ) : null}
      </div>
    </div>
  );
}