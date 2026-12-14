import { forwardRef, useEffect, useId, useRef, useState } from "react";

export type TopBarProps = {
  projectTitle?: string;
  projectVersion?: string;
  projectDirty?: boolean;
  onOpenProject?: () => void;
  onSaveProject?: () => void;
  onSaveProjectAs?: () => void;
  onExport?: () => void;
  exporting?: boolean;
  onSettings?: () => void;
  onHelp?: () => void;
  /** Stub: return to welcome hub (unsaved changes not blocked yet). */
  onCloseToWelcome?: () => void;
};

export const TopBar = forwardRef<HTMLButtonElement, TopBarProps>(function TopBar(
  {
    projectTitle = "Untitled Project",
    projectVersion = "v1",
    projectDirty = false,
    onOpenProject,
    onSaveProject,
    onSaveProjectAs,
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
  const menuRef = useRef<HTMLDivElement>(null);
  const hasFileActions = onOpenProject || onSaveProject || onSaveProjectAs;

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
          <button type="button" className="top-bar__project top-bar__project--menu" aria-label="Project menu" aria-expanded={menuOpen} aria-haspopup="menu" aria-controls={menuId} onClick={() => setMenuOpen((o) => !o)}>
            <span className="top-bar__project-name">{projectTitle}{projectDirty ? <span className="top-bar__dirty" title="Unsaved changes"> •</span> : null}</span>
            <span className="top-bar__project-version">{projectVersion}</span>
            <span className="top-bar__project-chevron" aria-hidden>▾</span>
          </button>
        ) : (
          <div className="top-bar__project" aria-label="Current project">
            <span className="top-bar__project-name">{projectTitle}</span>
            <span className="top-bar__project-version">{projectVersion}</span>
          </div>
        )}
        {menuOpen && hasFileActions ? (
          <ul id={menuId} className="top-bar__menu" role="menu">
            {onOpenProject ? <li role="none"><button type="button" role="menuitem" className="top-bar__menu-item" onClick={() => { setMenuOpen(false); onOpenProject(); }}>Open project…</button></li> : null}
            {onSaveProject ? <li role="none"><button type="button" role="menuitem" className="top-bar__menu-item" onClick={() => { setMenuOpen(false); onSaveProject(); }}>Save project</button></li> : null}
            {onSaveProjectAs ? <li role="none"><button type="button" role="menuitem" className="top-bar__menu-item" onClick={() => { setMenuOpen(false); onSaveProjectAs(); }}>Save project as…</button></li> : null}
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
        <button ref={exportButtonRef} type="button" className="btn btn--export" onClick={onExport} disabled={exporting}>{exporting ? "Exporting…" : "Export"}</button>
        <button
          type="button"
          className="btn btn--icon"
          aria-label="About RenderEdit Studio"
          title="About"
          onClick={onSettings}
        >
          ⚙
        </button>
        <button type="button" className="btn btn--icon" aria-label="Help" onClick={onHelp}>?</button>
      </div>
    </header>
  );
});
