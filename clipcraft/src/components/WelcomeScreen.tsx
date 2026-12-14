import "../styles/welcome-fonts.css";
import { WelcomeLogo } from "./WelcomeLogo";

export type WelcomeScreenProps = {
  onStartNewProject: () => void;
  onOpenExistingProject: () => void;
  desktopOnly?: boolean;
};

export function WelcomeScreen({
  onStartNewProject,
  onOpenExistingProject,
  desktopOnly = false,
}: WelcomeScreenProps) {
  return (
    <div className="welcome-screen">
      <div className="welcome-screen__card">
        <p className="welcome-screen__eyebrow">Offline video editor</p>
        <h1 className="welcome-screen__title">RenderEdit Studio</h1>
        <WelcomeLogo className="welcome-screen__logo" />
        <p className="welcome-screen__lead">
          Import media, edit on the timeline, and export MP4 — no cloud upload required.
        </p>
        <div className="welcome-screen__actions">
          <button type="button" className="btn btn--primary welcome-screen__btn" onClick={onStartNewProject}>
            Start new project
          </button>
          <button
            type="button"
            className="btn welcome-screen__btn"
            onClick={onOpenExistingProject}
            disabled={desktopOnly}
            title={desktopOnly ? "Open project requires the desktop app" : undefined}
          >
            Open existing project…
          </button>
        </div>
        {desktopOnly ? (
          <p className="welcome-screen__hint muted small">
            Browser preview — run <code>npm run tauri dev</code> to open <code>.prj</code> files and export.
          </p>
        ) : (
          <p className="welcome-screen__hint muted small">Projects use the <code>.prj</code> format (legacy <code>.oseproj</code> also opens).</p>
        )}
      </div>
    </div>
  );
}