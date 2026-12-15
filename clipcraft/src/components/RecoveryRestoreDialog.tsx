import { useEffect, useRef } from "react";
import type { RecoveryOffer } from "../lib/autosaveRecovery";

export type RecoveryRestoreDialogProps = {
  open: boolean;
  offer: RecoveryOffer | null;
  restoring?: boolean;
  onRestore: () => void;
  onDismiss: () => void;
};

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString();
}

export function RecoveryRestoreDialog({
  open,
  offer,
  restoring = false,
  onRestore,
  onDismiss,
}: RecoveryRestoreDialogProps) {
  const restoreRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    restoreRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !restoring) {
        e.preventDefault();
        onDismiss();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDismiss, open, restoring]);

  if (!open || !offer) return null;

  return (
    <div className="modal-backdrop" role="presentation" onClick={restoring ? undefined : onDismiss}>
      <div
        className="modal-card recovery-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="recovery-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="recovery-dialog-title" className="modal-card__title">
          Restore unsaved work?
        </h2>
        <p className="muted small">
          A recovery snapshot from <strong>{formatWhen(offer.savedAt)}</strong> looks newer than your last saved{" "}
          <code>.prj</code> file
          {offer.projectPath ? (
            <>
              {" "}
              (<span className="recovery-dialog__path">{offer.projectPath}</span>)
            </>
          ) : (
            " (unsaved project)"
          )}
          .
        </p>
        {offer.endedDuringExport ? (
          <p className="muted small">
            The last session ended while a video export was still running. Any partial file on disk may be unusable —
            check your export folder before re-exporting after you restore.
          </p>
        ) : null}
        <p className="muted small">
          Recovery keeps one rolling autosave in app data every few minutes while you edit (paused during export). It
          does not replace Save project — save to a <code>.prj</code> file when you are ready.
        </p>
        <div className="modal-card__actions">
          <button type="button" className="btn" onClick={onDismiss} disabled={restoring}>
            Discard recovery
          </button>
          <button
            ref={restoreRef}
            type="button"
            className="btn btn--primary"
            onClick={onRestore}
            disabled={restoring}
          >
            {restoring ? "Restoring…" : `Restore “${offer.title}”`}
          </button>
        </div>
      </div>
    </div>
  );
}