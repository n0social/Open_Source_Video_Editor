import { useEffect, useRef } from "react";

export type UnsavedChangesDialogProps = {
  open: boolean;
  saving?: boolean;
  onCancel: () => void;
  onDiscard: () => void;
  onSave: () => void;
};

export function UnsavedChangesDialog({
  open,
  saving = false,
  onCancel,
  onDiscard,
  onSave,
}: UnsavedChangesDialogProps) {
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
        aria-labelledby="unsaved-dialog-title"
        aria-describedby="unsaved-dialog-desc"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="unsaved-dialog-title" className="modal-card__title">
          Save project?
        </h2>
        <p id="unsaved-dialog-desc" className="muted small">
          This project has unsaved changes. Save your <code>.prj</code> file before leaving — exporting video does
          not save the project.
        </p>
        <div className="modal-card__actions">
          <button type="button" className="btn" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
          <button type="button" className="btn" onClick={onDiscard} disabled={saving}>
            Don&apos;t save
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
