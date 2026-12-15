import { useEffect, useRef, useState } from "react";
import {
  AUTOSAVE_INTERVAL_OPTIONS,
  readAutosaveIntervalMinutes,
  writeAutosaveIntervalMinutes,
  type AutosaveIntervalMinutes,
} from "../lib/projectSavePrefs";
import { readExportDefaults, writeExportDefaults } from "../lib/exportPrefs";
import {
  EXPORT_QUALITY_HINT,
  EXPORT_QUALITY_OPTION_LABEL,
} from "../lib/exportQuality";
import { FAQ_BLOB_URL } from "../lib/repoLinks";
import { revealAppDataFolder } from "../lib/appDataDir";
import { openInSystemBrowser } from "../lib/openExternal";
import { isTauri } from "../lib/tauri";
import type { ExportQuality } from "../types";

export type SettingsDialogProps = {
  exportQuality: ExportQuality;
  onExportQualityChange: (quality: ExportQuality) => void;
  exportMatchSourceFps: boolean;
  onExportMatchSourceFpsChange: (value: boolean) => void;
  onAutosaveIntervalChange: (minutes: AutosaveIntervalMinutes) => void;
  onOpenAbout: () => void;
  onClose: () => void;
};

export function SettingsDialog({
  exportQuality,
  onExportQualityChange,
  exportMatchSourceFps,
  onExportMatchSourceFpsChange,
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
              const q = e.target.value as ExportQuality;
              onExportQualityChange(q);
              if (isTauri()) void writeExportDefaults({ quality: q });
            }}
          >
            <option value="high">{EXPORT_QUALITY_OPTION_LABEL.high}</option>
            <option value="balanced">{EXPORT_QUALITY_OPTION_LABEL.balanced}</option>
            <option value="compact">{EXPORT_QUALITY_OPTION_LABEL.compact}</option>
          </select>
          <p className="muted small settings-dialog__hint">{EXPORT_QUALITY_HINT[exportQuality]}</p>
          <label className="modal-field modal-field--checkbox settings-dialog__checkbox">
            <input
              type="checkbox"
              checked={exportMatchSourceFps}
              onChange={(e) => {
                const checked = e.target.checked;
                onExportMatchSourceFpsChange(checked);
                if (isTauri()) void writeExportDefaults({ matchSourceFps: checked });
              }}
            />
            Match source frame rate on export (recommended for phone / 29.97 fps footage)
          </label>
          <p className="muted small settings-dialog__hint">
            When on, each clip keeps its probed fps when possible. Turn off to force the sequence
            frame rate ({`Project → Sequence`} fps) for every clip.
          </p>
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