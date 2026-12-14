import { useEffect, useRef } from "react";

export type SaveBeforeExportDialogProps = {
  open: boolean;
  saving?: boolean;
  onCancel: () => void;
  onExportAnyway: () => void;
  onSave: () => void;
};

export function SaveBeforeExportDialog({
  open,
  saving = false,
  onCancel,
  onExportAnyway,
  onSave,
}: SaveBeforeExportDialogProps) {
  const saveRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    saveRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel, saving]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" role="presentation" onClick={saving ? undefined : onCancel}>
      <div
        className="modal-card unsaved-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="save-before-export-title"
        aria-describedby="save-before-export-desc"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="save-before-export-title" className="modal-card__title">
          Save project before exporting?
        </h2>
        <p id="save-before-export-desc" className="muted small">
          This project has unsaved changes. Export uses your current timeline but does not write your{" "}
          <code>.prj</code> file — save first if you want the project file to match what you export.
        </p>
        <div className="modal-card__actions">
          <button type="button" className="btn" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
          <button type="button" className="btn" onClick={onExportAnyway} disabled={saving}>
            Export anyway
          </button>
          <button
            ref={saveRef}
            type="button"
            className="btn btn--primary"
            onClick={onSave}
            disabled={saving}
          >
            {saving ? "Saving…" : "Save project"}
          </button>
        </div>
      </div>
    </div>
  );
}
