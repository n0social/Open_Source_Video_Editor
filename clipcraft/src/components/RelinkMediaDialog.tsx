import { useEffect, useRef } from "react";
import type { MediaAsset } from "../types";

export type RelinkMediaDialogProps = {
  open: boolean;
  missingAssets: MediaAsset[];
  onRelink: (assetId: string) => void;
  onSkip: (assetId: string) => void;
  onDone: () => void;
  busyAssetId?: string | null;
};

export function RelinkMediaDialog({
  open,
  missingAssets,
  onRelink,
  onSkip,
  onDone,
  busyAssetId = null,
}: RelinkMediaDialogProps) {
  const doneRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    doneRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busyAssetId) {
        e.preventDefault();
        onDone();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busyAssetId, onDone, open]);

  if (!open || missingAssets.length === 0) return null;

  return (
    <div className="modal-backdrop" role="presentation" onClick={busyAssetId ? undefined : onDone}>
      <div
        className="modal-card relink-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="relink-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="relink-dialog-title" className="modal-card__title">
          Relink missing media
        </h2>
        <p className="muted small">
          Some bin files are missing on disk. Pick a replacement file for each item, or skip for now.
          Relinking marks the project as unsaved until you save.
        </p>
        <ul className="relink-dialog__list">
          {missingAssets.map((asset) => (
            <li key={asset.id} className="relink-dialog__row">
              <RelinkAssetMeta asset={asset} />
              <span className="relink-dialog__actions">
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={busyAssetId != null}
                  onClick={() => onRelink(asset.id)}
                >
                  {busyAssetId === asset.id ? "Locating…" : "Choose file…"}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={busyAssetId != null}
                  onClick={() => onSkip(asset.id)}
                >
                  Skip
                </button>
              </span>
            </li>
          ))}
        </ul>
        <div className="modal-card__actions">
          <button ref={doneRef} type="button" className="btn" onClick={onDone} disabled={busyAssetId != null}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

function RelinkAssetMeta({ asset }: { asset: MediaAsset }) {
  return (
    <div className="relink-dialog__meta">
      <span className="relink-dialog__name">{asset.name}</span>
      <span className="relink-dialog__path muted small" title={asset.path}>
        {asset.path}
      </span>
    </div>
  );
}