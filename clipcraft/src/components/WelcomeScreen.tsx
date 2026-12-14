import "../styles/welcome-fonts.css";
import type { RecentProjectEntry } from "../lib/recentProjects";
import { WelcomeLogo } from "./WelcomeLogo";

export type WelcomeScreenProps = {
  onStartNewProject: () => void;
  onOpenExistingProject: () => void;
  recentProjects?: RecentProjectEntry[];
  onOpenRecentProject?: (path: string) => void;
  desktopOnly?: boolean;
};

function shortPath(path: string): string {
  const parts = path.split(/[/\\]/);
  if (parts.length <= 3) return path;
  return `…/${parts.slice(-2).join("/")}`;
}

export function WelcomeScreen({
  onStartNewProject,
  onOpenExistingProject,
  recentProjects = [],
  onOpenRecentProject,
  desktopOnly = false,
}: WelcomeScreenProps) {
  return (
    <div className="welcome-screen">
      <div className="welcome-screen__card">
        <p className="welcome-screen__eyebrow">Offline video editor</p>
        <h1 className="welcome-screen__title">RenderEdit Studio</h1>
        <WelcomeLogo className="welcome-screen__logo" />
        <p className="welcome-screen__lead">
          Import media, edit on the timeline, then <strong>export video</strong> (MP4) or{" "}
          <strong>save project</strong> (<code>.prj</code>) — no cloud upload required.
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
        {!desktopOnly && recentProjects.length > 0 && onOpenRecentProject ? (
          <div className="welcome-screen__recent" aria-labelledby="welcome-recent-heading">
            <h2 id="welcome-recent-heading" className="welcome-screen__recent-title">
              Recent projects
            </h2>
            <ul className="welcome-screen__recent-list">
              {recentProjects.map((entry) => (
                <li key={entry.path}>
                  <button
                    type="button"
                    className="welcome-screen__recent-item"
                    onClick={() => onOpenRecentProject(entry.path)}
                    title={entry.path}
                  >
                    <span className="welcome-screen__recent-name">{entry.title}</span>
                    <span className="welcome-screen__recent-path muted small">{shortPath(entry.path)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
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