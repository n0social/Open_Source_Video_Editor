import { forwardRef } from "react";

export type TopBarProps = {
  projectTitle?: string;
  projectVersion?: string;
  onExport?: () => void;
  exporting?: boolean;
  onSettings?: () => void;
  onHelp?: () => void;
};

export const TopBar = forwardRef<HTMLButtonElement, TopBarProps>(function TopBar(
  {
    projectTitle = "Untitled Project",
    projectVersion = "v1",
    onExport,
    exporting = false,
    onSettings,
    onHelp,
  },
  exportButtonRef,
) {
  return (
    <header className="top-bar" role="banner">
      <div className="top-bar__brand">
        <span className="top-bar__logo" aria-hidden>
          ▶
        </span>
        <span className="top-bar__app-name">Video Editor</span>
      </div>
      <div className="top-bar__project" aria-label="Current project">
        <span className="top-bar__project-name">{projectTitle}</span>
        <span className="top-bar__project-version">{projectVersion}</span>
        <span className="top-bar__project-chevron" aria-hidden>
          ▾
        </span>
      </div>
      <div className="top-bar__actions">
        <button
          ref={exportButtonRef}
          type="button"
          className="btn btn--export"
          onClick={onExport}
          disabled={exporting}
        >
          {exporting ? "Exporting…" : "Export"}
        </button>
        <button
          type="button"
          className="btn btn--icon"
          aria-label="Settings"
          onClick={onSettings}
        >
          ⚙
        </button>
        <button
          type="button"
          className="btn btn--icon"
          aria-label="Help"
          onClick={onHelp}
        >
          ?
        </button>
      </div>
    </header>
  );
});