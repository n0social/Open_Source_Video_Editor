/** Display title for a project that has not been saved to disk yet. */
export const DEFAULT_NEW_PROJECT_TITLE = "Untitled";

/** Legacy default from early MVP builds — still treated as unsaved placeholder. */
export const LEGACY_DEFAULT_PROJECT_TITLE = "Untitled Project";

export function isDefaultNewTitle(title: string): boolean {
  const t = title.trim();
  return t === DEFAULT_NEW_PROJECT_TITLE || t === LEGACY_DEFAULT_PROJECT_TITLE;
}

export function titleFromProjectPath(path: string): string {
  const parts = path.split(/[/\\]/);
  const base = parts[parts.length - 1] || path;
  return base.replace(/\.prj$/i, "") || base;
}

/** Title shown in the top bar (filename when saved but meta title is still default). */
export function displayProjectTitle(title: string, projectPath: string | null): string {
  if (projectPath && isDefaultNewTitle(title)) {
    return titleFromProjectPath(projectPath);
  }
  return title.trim() || DEFAULT_NEW_PROJECT_TITLE;
}

export function titleAfterSave(currentTitle: string, savedPath: string): string {
  return isDefaultNewTitle(currentTitle) ? titleFromProjectPath(savedPath) : currentTitle;
}
