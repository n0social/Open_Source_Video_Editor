import { useCallback, useEffect, useRef, useState } from "react";
import {
  pickRelinkMediaFolder,
  relinkMissingAssetsFromFolder,
  type BatchRelinkFromFolderResult,
} from "../lib/mediaRelink";
import { isTauri } from "../lib/tauri";
import type { MediaAsset } from "../types";

export type RelinkMediaDialogProps = {
  open: boolean;
  missingAssets: MediaAsset[];
  onRelink: (assetId: string) => void;
  onSkip: (assetId: string) => void;
  onDone: () => void;
  onBatchRelinkComplete: (result: BatchRelinkFromFolderResult) => void;
  onBatchRelinkError: (message: string) => void;
  busyAssetId?: string | null;
};

export function RelinkMediaDialog({
  open,
  missingAssets,
  onRelink,
  onSkip,
  onDone,
  onBatchRelinkComplete,
  onBatchRelinkError,
  busyAssetId = null,
}: RelinkMediaDialogProps) {
  const doneRef = useRef<HTMLButtonElement>(null);
  const [batchBusy, setBatchBusy] = useState(false);
  const anyBusy = batchBusy || busyAssetId != null;

  useEffect(() => {
    if (!open) {
      setBatchBusy(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    doneRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !anyBusy) {
        e.preventDefault();
        onDone();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [anyBusy, onDone, open]);

  const relinkAllFromFolder = useCallback(async () => {
    if (!isTauri() || missingAssets.length === 0) return;
    setBatchBusy(true);
    try {
      const folder = await pickRelinkMediaFolder();
      if (!folder) return;
      const result = await relinkMissingAssetsFromFolder(missingAssets, folder);
      onBatchRelinkComplete(result);
    } catch (err) {
      onBatchRelinkError(err instanceof Error ? err.message : String(err));
    } finally {
      setBatchBusy(false);
    }
  }, [missingAssets, onBatchRelinkComplete, onBatchRelinkError]);

  if (!open || missingAssets.length === 0) return null;

  return (
    <div className="modal-backdrop" role="presentation" onClick={anyBusy ? undefined : onDone}>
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
          Some bin files are missing on disk. Pick a replacement file for each item, relink all matches from
          one folder by file name, or skip for now. Relinking marks the project as unsaved until you save.
        </p>
        {isTauri() ? (
          <div className="relink-dialog__batch">
            <button
              type="button"
              className="btn"
              disabled={anyBusy}
              onClick={() => void relinkAllFromFolder()}
            >
              {batchBusy ? "Matching files…" : "Relink all from folder…"}
            </button>
          </div>
        ) : null}
        <ul className="relink-dialog__list">
          {missingAssets.map((asset) => (
            <li key={asset.id} className="relink-dialog__row">
              <RelinkAssetMeta asset={asset} />
              <span className="relink-dialog__actions">
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={anyBusy}
                  onClick={() => onRelink(asset.id)}
                >
                  {busyAssetId === asset.id ? "Locating…" : "Choose file…"}
                </button>
                <button type="button" className="btn" disabled={anyBusy} onClick={() => onSkip(asset.id)}>
                  Skip
                </button>
              </span>
            </li>
          ))}
        </ul>
        <div className="modal-card__actions">
          <button ref={doneRef} type="button" className="btn" onClick={onDone} disabled={anyBusy}>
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