import { useEffect, useRef } from "react";

export type UnsavedChangesIntent = "quit" | "leave";

export type UnsavedChangesDialogProps = {
  open: boolean;
  intent?: UnsavedChangesIntent;
  saving?: boolean;
  /** Close dialog only — user stays on current screen (red × or Escape). */
  onDismiss: () => void;
  onDiscard: () => void;
  onSave: () => void;
};

export function UnsavedChangesDialog({
  open,
  intent = "leave",
  saving = false,
  onDismiss,
  onDiscard,
  onSave,
}: UnsavedChangesDialogProps) {
  const saveRef = useRef<HTMLButtonElement>(null);
  const quitting = intent === "quit";

  useEffect(() => {
    if (!open) return;
    saveRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) {
        e.preventDefault();
        onDismiss();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onDismiss, saving]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" role="presentation">
      <div
        className="modal-card unsaved-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="unsaved-dialog-title"
        aria-describedby="unsaved-dialog-desc"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="unsaved-dialog__close"
          onClick={onDismiss}
          disabled={saving}
          aria-label="Close dialog and keep editing"
        >
          ×
        </button>
        <h2 id="unsaved-dialog-title" className="modal-card__title">
          {quitting ? "Save before quitting?" : "Save project?"}
        </h2>
        <p id="unsaved-dialog-desc" className="muted small">
          {quitting ? (
            <>
              This project has unsaved changes. Choose <strong>Don&apos;t save &amp; quit</strong> to exit
              without saving, or <strong>Save &amp; quit</strong> to write your <code>.prj</code> file and
              then close the app. Use <strong>×</strong> to keep working.
            </>
          ) : (
            <>
              This project has unsaved changes. Save your <code>.prj</code> file before leaving — exporting
              video does not save the project. Use <strong>×</strong> to stay on this project.
            </>
          )}
        </p>
        <div className="modal-card__actions">
          <button type="button" className="btn" onClick={onDiscard} disabled={saving}>
            {quitting ? "Don't save & quit" : "Don't save"}
          </button>
          <button
            ref={saveRef}
            type="button"
            className="btn btn--primary"
            onClick={onSave}
            disabled={saving}
          >
            {saving ? "Saving…" : quitting ? "Save & quit" : "Save project"}
          </button>
        </div>
      </div>
    </div>
  );
}