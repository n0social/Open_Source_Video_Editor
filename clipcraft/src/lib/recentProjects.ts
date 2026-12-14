import { pathExists, readAppDataJson, writeAppDataJson } from "./appStorage";
import { openProjectFile } from "./project-io";
import { displayProjectTitle } from "./projectTitle";

const RECENT_FILE = "recent.json";
const MAX_RECENT = 8;

export type RecentProjectEntry = {
  path: string;
  title: string;
  openedAt: string;
};

type RecentFileBody = {
  projects: RecentProjectEntry[];
};

async function readRecentBody(): Promise<RecentFileBody> {
  return readAppDataJson<RecentFileBody>(RECENT_FILE, { projects: [] });
}

async function writeRecentBody(body: RecentFileBody): Promise<void> {
  await writeAppDataJson(RECENT_FILE, body);
}

async function filterExisting(entries: RecentProjectEntry[]): Promise<RecentProjectEntry[]> {
  const out: RecentProjectEntry[] = [];
  for (const entry of entries) {
    if (await pathExists(entry.path)) out.push(entry);
  }
  return out;
}

export async function loadRecentProjects(): Promise<RecentProjectEntry[]> {
  const body = await readRecentBody();
  const existing = await filterExisting(body.projects);
  if (existing.length !== body.projects.length) {
    await writeRecentBody({ projects: existing });
  }
  return existing.slice(0, MAX_RECENT);
}

export async function recordRecentProject(path: string, title: string): Promise<void> {
  const displayTitle = displayProjectTitle(title, path);
  const entry: RecentProjectEntry = {
    path,
    title: displayTitle,
    openedAt: new Date().toISOString(),
  };
  const body = await readRecentBody();
  const next = [entry, ...body.projects.filter((p) => p.path !== path)].slice(0, MAX_RECENT);
  await writeRecentBody({ projects: next });
}

export async function openRecentProjectFile(path: string) {
  const loaded = await openProjectFile(path);
  await recordRecentProject(loaded.projectPath, loaded.title);
  return loaded;
}
