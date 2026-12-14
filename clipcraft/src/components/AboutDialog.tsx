import { useEffect, useRef } from "react";
import { APP_VERSION, APP_VERSION_LABEL } from "../lib/appVersion";

const REPO_URL = "https://github.com/n0social/Open_Source_Video_Editor";
const FEATURES_URL = `${REPO_URL}/blob/main/docs/FEATURES.md`;
const RELEASE_NOTES_URL = `${REPO_URL}/blob/main/docs/SHIP_V1.20.md`;

export type AboutDialogProps = {
  ffmpegLabel?: string;
  onClose: () => void;
};

export function AboutDialog({ ffmpegLabel, onClose }: AboutDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);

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

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card about-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="about-dialog-title" className="modal-card__title">
          About RenderEdit Studio
        </h2>
        <p className="about-dialog__version" title={`Semantic version ${APP_VERSION}`}>
          Version {APP_VERSION_LABEL}
        </p>
        <p className="muted small">
          Offline desktop video editor — timeline edit, color, audio, transitions, and export
          through bundled FFmpeg. Project files use <strong>.prj</strong> (legacy{" "}
          <code>.oseproj</code> still opens).
        </p>
        {ffmpegLabel ? (
          <p className="muted small about-dialog__ffmpeg" title={ffmpegLabel}>
            {ffmpegLabel}
          </p>
        ) : null}
        <p className="small">
          <a href={RELEASE_NOTES_URL} target="_blank" rel="noopener noreferrer">
            V1.20 release notes
          </a>
          {" · "}
          <a href={FEATURES_URL} target="_blank" rel="noopener noreferrer">
            Feature roadmap
          </a>
          {" · "}
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
            Source on GitHub
          </a>
        </p>
        <div className="modal-card__actions">
          <button ref={cancelRef} type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}