import { useEffect, useRef, useState } from "react";
import {
  AUTOSAVE_INTERVAL_OPTIONS,
  readAutosaveIntervalMinutes,
  writeAutosaveIntervalMinutes,
  type AutosaveIntervalMinutes,
} from "../lib/projectSavePrefs";
import { readExportDefaults, writeExportDefaults } from "../lib/exportPrefs";
import { FAQ_BLOB_URL } from "../lib/repoLinks";
import { revealAppDataFolder } from "../lib/appDataDir";
import { openInSystemBrowser } from "../lib/openExternal";
import { isTauri } from "../lib/tauri";
import type { DeleteMode, ExportQuality } from "../types";

const EXPORT_QUALITY_HINT: Record<ExportQuality, string> = {
  high: "CRF 18 — best quality, slower encode; keeps source resolution.",
  balanced: "CRF 23 — good balance of size and quality.",
  compact: "720p max width — smaller file, faster encode.",
};

export type SettingsDialogProps = {
  defaultDeleteMode: DeleteMode;
  onDefaultDeleteModeChange: (mode: DeleteMode) => void;
  exportQuality: ExportQuality;
  onExportQualityChange: (quality: ExportQuality) => void;
  exportNormalizePeak: boolean;
  onExportNormalizePeakChange: (value: boolean) => void;
  exportWriteChapters: boolean;
  onExportWriteChaptersChange: (value: boolean) => void;
  onAutosaveIntervalChange: (minutes: AutosaveIntervalMinutes) => void;
  onOpenAbout: () => void;
  onClose: () => void;
};

export function SettingsDialog({
  defaultDeleteMode,
  onDefaultDeleteModeChange,
  exportQuality,
  onExportQualityChange,
  exportNormalizePeak,
  onExportNormalizePeakChange,
  exportWriteChapters,
  onExportWriteChaptersChange,
  onAutosaveIntervalChange,
  onOpenAbout,
  onClose,
}: SettingsDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [autosaveMinutes, setAutosaveMinutes] = useState<AutosaveIntervalMinutes | null>(null);
  const [lastExportPath, setLastExportPath] = useState<string | null>(null);

  useEffect(() => {
    if (!isTauri()) return;
    void Promise.all([readAutosaveIntervalMinutes(), readExportDefaults()]).then(
      ([minutes, exports]) => {
        setAutosaveMinutes(minutes);
        setLastExportPath(exports.lastExportPath);
      },
    );
  }, []);

  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const openFaq = () => {
    void openInSystemBrowser(FAQ_BLOB_URL);
  };

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card settings-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="settings-dialog-title" className="modal-card__title">
          Settings
        </h2>

        <section className="settings-dialog__section" aria-labelledby="settings-editing-heading">
          <h3 id="settings-editing-heading" className="settings-dialog__heading">
            Editing
          </h3>
          <label className="settings-dialog__field" htmlFor="settings-delete-mode">
            Default delete mode
          </label>
          <select
            id="settings-delete-mode"
            className="settings-dialog__select"
            value={defaultDeleteMode}
            onChange={(e) => onDefaultDeleteModeChange(e.target.value as DeleteMode)}
          >
            <option value="lift">Lift (leave gap)</option>
            <option value="ripple">Ripple (close gap)</option>
          </select>
          <p className="muted small settings-dialog__hint">
            Used when you press Delete. Hold Shift for the other mode. The timeline footer mirrors
            this choice.
          </p>
        </section>

        {isTauri() && autosaveMinutes != null ? (
          <section className="settings-dialog__section" aria-labelledby="settings-recovery-heading">
            <h3 id="settings-recovery-heading" className="settings-dialog__heading">
              Recovery
            </h3>
            <label className="settings-dialog__field" htmlFor="settings-autosave-interval">
              Autosave interval
            </label>
            <select
              id="settings-autosave-interval"
              className="settings-dialog__select"
              value={autosaveMinutes}
              onChange={(e) => {
                const minutes = Number(e.target.value) as AutosaveIntervalMinutes;
                setAutosaveMinutes(minutes);
                void writeAutosaveIntervalMinutes(minutes).then(() => {
                  onAutosaveIntervalChange(minutes);
                });
              }}
            >
              {AUTOSAVE_INTERVAL_OPTIONS.map(({ minutes, label }) => (
                <option key={minutes} value={minutes}>
                  {label}
                </option>
              ))}
            </select>
            <p className="muted small settings-dialog__hint">
              Recovery snapshots live in app data while you edit. Use <strong>Save project</strong>{" "}
              for your <code>.prj</code> file.
            </p>
          </section>
        ) : null}

        <section className="settings-dialog__section" aria-labelledby="settings-export-heading">
          <h3 id="settings-export-heading" className="settings-dialog__heading">
            Export defaults
          </h3>
          <label className="settings-dialog__field" htmlFor="settings-export-quality">
            Default quality
          </label>
          <select
            id="settings-export-quality"
            className="settings-dialog__select"
            value={exportQuality}
            onChange={(e) => {
              const quality = e.target.value as ExportQuality;
              onExportQualityChange(quality);
              if (isTauri()) void writeExportDefaults({ quality });
            }}
          >
            <option value="high">High</option>
            <option value="balanced">Balanced</option>
            <option value="compact">Compact (720p)</option>
          </select>
          <p className="muted small settings-dialog__hint">{EXPORT_QUALITY_HINT[exportQuality]}</p>
          <label className="modal-field modal-field--checkbox settings-dialog__checkbox">
            <input
              type="checkbox"
              checked={exportNormalizePeak}
              onChange={(e) => {
                const checked = e.target.checked;
                onExportNormalizePeakChange(checked);
                if (isTauri()) void writeExportDefaults({ normalizePeak: checked });
              }}
            />
            Normalize audio peak to −1 dBTP (default for new exports)
          </label>
          <label className="modal-field modal-field--checkbox settings-dialog__checkbox">
            <input
              type="checkbox"
              checked={exportWriteChapters}
              onChange={(e) => {
                const checked = e.target.checked;
                onExportWriteChaptersChange(checked);
                if (isTauri()) void writeExportDefaults({ writeChapters: checked });
              }}
            />
            Write YouTube chapters sidecar from markers (default)
          </label>
          {isTauri() && lastExportPath ? (
            <p className="muted small settings-dialog__hint" title={lastExportPath}>
              Last export: <code className="settings-dialog__path">{lastExportPath}</code>
            </p>
          ) : null}
        </section>

        <section className="settings-dialog__section" aria-labelledby="settings-help-heading">
          <h3 id="settings-help-heading" className="settings-dialog__heading">
            Help &amp; data
          </h3>
          <div className="settings-dialog__actions-row">
            <button type="button" className="btn btn--compact" onClick={openFaq}>
              Open FAQ on GitHub
            </button>
            {isTauri() ? (
              <button
                type="button"
                className="btn btn--compact"
                onClick={() => void revealAppDataFolder()}
              >
                Reveal app data folder
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn--compact"
              onClick={() => {
                onClose();
                onOpenAbout();
              }}
            >
              About RenderEdit Studio…
            </button>
          </div>
        </section>

        <div className="modal-card__actions">
          <button ref={cancelRef} type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}