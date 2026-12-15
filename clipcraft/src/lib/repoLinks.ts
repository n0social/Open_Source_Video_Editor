/** GitHub repo paths for in-app links (FAQ, docs). */
export const REPO_SLUG = "n0social/Open_Source_Video_Editor";

/** Default branch after docs ship on main. */
export const REPO_DEFAULT_BRANCH = "main";

/**
 * Branch that hosts `docs/FAQ.md` until it is merged to `main`.
 * Update to `REPO_DEFAULT_BRANCH` once FAQ is on main for released builds.
 */
export const FAQ_DOC_BRANCH = "cursor/wave3-integration-8a33";

const blob = (branch: string, path: string) =>
  `https://github.com/${REPO_SLUG}/blob/${branch}/${path}`;

export const REPO_URL = `https://github.com/${REPO_SLUG}`;
export const FEATURES_BLOB_URL = blob(REPO_DEFAULT_BRANCH, "docs/FEATURES.md");
export const RELEASE_NOTES_BLOB_URL = blob(REPO_DEFAULT_BRANCH, "docs/SHIP_V1.20.md");
export const FAQ_BLOB_URL = blob(FAQ_DOC_BRANCH, "docs/FAQ.md");