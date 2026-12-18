import { forwardRef, useEffect, useId, useRef, useState } from "react";
import type { RecentProjectEntry } from "../../lib/recentProjects";
import { isDefaultNewTitle } from "../../lib/projectTitle";

export type TopBarProps = {
  projectTitle?: string;
  projectMetaTitle?: string;
  projectVersion?: string;
  projectDirty?: boolean;
  onProjectTitleChange?: (title: string) => void;
  onOpenProject?: () => void;
  onSaveProject?: () => void;
  onSaveProjectAs?: () => void;
  recentProjects?: RecentProjectEntry[];
  onOpenRecentProject?: (path: string) => void;
  onExport?: () => void;
  exporting?: boolean;
  onSettings?: () => void;
  onHelp?: () => void;
  onCloseToWelcome?: () => void;
};

export const TopBar = forwardRef<HTMLButtonElement, TopBarProps>(function TopBar(
  {
    projectTitle = "Untitled",
    projectMetaTitle,
    projectVersion = "v1",
    projectDirty = false,
    onProjectTitleChange,
    onOpenProject,
    onSaveProject,
    onSaveProjectAs,
    recentProjects = [],
    onOpenRecentProject,
    onExport,
    exporting = false,
    onSettings,
    onHelp,
    onCloseToWelcome,
  },
  exportButtonRef,
) {
  const menuId = useId();
  const [menuOpen, setMenuOpen] = useState(false);
  const [titleEditing, setTitleEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const hasFileActions = onOpenProject || onSaveProject || onSaveProjectAs;
  const metaTitle = projectMetaTitle ?? projectTitle;

  const commitTitleEdit = () => {
    setTitleEditing(false);
    if (!onProjectTitleChange) return;
    const next = titleDraft.trim();
    onProjectTitleChange(next.length > 0 ? next : metaTitle);
  };

  const startTitleEdit = () => {
    if (!onProjectTitleChange || menuOpen) return;
    const seed = isDefaultNewTitle(metaTitle) ? projectTitle : metaTitle;
    setTitleDraft(seed);
    setTitleEditing(true);
  };

  useEffect(() => {
    if (titleEditing) titleInputRef.current?.select();
  }, [titleEditing]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [menuOpen]);

  return (
    <header className="top-bar" role="banner">
      <div className="top-bar__brand">
        <span className="top-bar__logo" aria-hidden>
          ▶
        </span>
        <span className="top-bar__app-name">RenderEdit Studio</span>
      </div>
      <div className="top-bar__project-wrap" ref={menuRef}>
        {hasFileActions ? (
          <div className="top-bar__project-row">
            {titleEditing && onProjectTitleChange ? (
              <input
                ref={titleInputRef}
                className="top-bar__title-input"
                aria-label="Project title"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={() => commitTitleEdit()}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    commitTitleEdit();
                  }
                  if (e.key === "Escape") {
                    e.preventDefault();
                    setTitleEditing(false);
                  }
                }}
              />
            ) : (
              <button
                type="button"
                className="top-bar__title-edit"
                title="Click to rename project (saved in .prj meta, not the file name)"
                disabled={!onProjectTitleChange}
                onClick={startTitleEdit}
              >
                <span className="top-bar__project-name">
                  {projectTitle}
                  {projectDirty ? (
                    <span className="top-bar__dirty" title="Unsaved changes">
                      {" "}
                      •
                    </span>
                  ) : null}
                </span>
              </button>
            )}
            <button
              type="button"
              className="top-bar__project top-bar__project--menu"
              aria-label="Project menu"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-controls={menuId}
              onClick={() => setMenuOpen((o) => !o)}
            >
              <span className="top-bar__project-version">{projectVersion}</span>
              <span className="top-bar__project-chevron" aria-hidden>
                ▾
              </span>
            </button>
          </div>
        ) : (
          <div className="top-bar__project" aria-label="Current project">
            <span className="top-bar__project-name">{projectTitle}</span>
            <span className="top-bar__project-version">{projectVersion}</span>
          </div>
        )}
        {menuOpen && hasFileActions ? (
          <ul id={menuId} className="top-bar__menu" role="menu">
            {onOpenProject ? (
              <li role="none">
                <button
                  type="button"
                  role="menuitem"
                  className="top-bar__menu-item"
                  title="Open a .prj project file from disk"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenProject();
                  }}
                >
                  Open project…
                </button>
              </li>
            ) : null}
            {recentProjects.length > 0 && onOpenRecentProject
              ? recentProjects.map((entry) => (
                  <li key={entry.path} role="none" className="top-bar__menu-recent">
                    <button
                      type="button"
                      role="menuitem"
                      className="top-bar__menu-item top-bar__menu-item--recent"
                      title={entry.path}
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenRecentProject(entry.path);
                      }}
                    >
                      {entry.title}
                    </button>
                  </li>
                ))
              : null}
            {onSaveProject ? (
              <li role="none">
                <button
                  type="button"
                  role="menuitem"
                  className="top-bar__menu-item"
                  title="Save timeline and settings to a .prj file (not a video export)"
                  onClick={() => {
                    setMenuOpen(false);
                    onSaveProject();
                  }}
                >
                  Save project
                </button>
              </li>
            ) : null}
            {onSaveProjectAs ? (
              <li role="none">
                <button
                  type="button"
                  role="menuitem"
                  className="top-bar__menu-item"
                  title="Save a copy of the project as a new .prj file"
                  onClick={() => {
                    setMenuOpen(false);
                    onSaveProjectAs();
                  }}
                >
                  Save project as…
                </button>
              </li>
            ) : null}
            {onSettings ? (
              <li role="none">
                <button
                  type="button"
                  role="menuitem"
                  className="top-bar__menu-item"
                  onClick={() => {
                    setMenuOpen(false);
                    onSettings();
                  }}
                >
                  Settings…
                </button>
              </li>
            ) : null}
            {onCloseToWelcome ? (
              <li role="none">
                <button
                  type="button"
                  role="menuitem"
                  className="top-bar__menu-item top-bar__menu-item--muted"
                  onClick={() => {
                    setMenuOpen(false);
                    onCloseToWelcome();
                  }}
                >
                  Back to welcome…
                </button>
              </li>
            ) : null}
          </ul>
        ) : null}
      </div>
      <div className="top-bar__actions">
        {onSaveProject ? (
          <button
            type="button"
            className="btn"
            onClick={onSaveProject}
            title="Save the project (.prj). This does not export a video."
            aria-label="Save project"
          >
            Save
          </button>
        ) : null}
        <button
          ref={exportButtonRef}
          type="button"
          className="btn btn--export"
          onClick={onExport}
          disabled={exporting}
          title="Export video (MP4) — renders your timeline; does not save the .prj project"
          aria-label={exporting ? "Exporting video" : "Export video (MP4)"}
        >
          {exporting ? "Exporting…" : "Export video"}
        </button>
        <button
          type="button"
          className="btn btn--icon"
          aria-label="Settings"
          title="Settings"
          onClick={onSettings}
        >
          ⚙
        </button>
        <button
          type="button"
          className="btn btn--icon"
          aria-label="Help — open FAQ on GitHub"
          title="FAQ on GitHub"
          onClick={onHelp}
        >
          ?
        </button>
      </div>
    </header>
  );
});