/** @deprecated Use `TopBar`, `StatusBar`, and export flow in `App` — kept for reference during shell migration. */
import type { ExportQuality } from "../types";

type Props = {
  onImport: () => void;
  onSlice: () => void;
  sliceDisabled: boolean;
  onExport: () => void;
  exporting: boolean;
  quality: ExportQuality;
  onQualityChange: (q: ExportQuality) => void;
  ffmpegLabel: string;
};

export function Toolbar({
  onImport,
  onSlice,
  sliceDisabled,
  onExport,
  exporting,
  quality,
  onQualityChange,
  ffmpegLabel,
}: Props) {
  return (
    <header className="toolbar">
      <div className="brand">
        <span className="brand-mark" aria-hidden>
          ▶
        </span>
        <div>
          <strong>RenderEdit Studio</strong>
          <span className="brand-sub">Offline video editor</span>
        </div>
      </div>
      <div className="toolbar-actions">
        <button type="button" className="btn" onClick={onImport}>
          Import clips
        </button>
        <button
          type="button"
          className="btn"
          onClick={onSlice}
          disabled={sliceDisabled}
          title="Split at playhead (S)"
        >
          Slice
        </button>
        <label className="quality">
          Export quality
          <select
            value={quality}
            onChange={(e) => onQualityChange(e.target.value as ExportQuality)}
          >
            <option value="high">High</option>
            <option value="balanced">Balanced</option>
            <option value="compact">Compact (720p)</option>
          </select>
        </label>
        <button
          type="button"
          className="btn primary"
          onClick={onExport}
          disabled={exporting}
        >
          {exporting ? "Exporting…" : "Export MP4"}
        </button>
      </div>
      <p className="ffmpeg-hint" title={ffmpegLabel}>
        {ffmpegLabel}
      </p>
    </header>
  );
}