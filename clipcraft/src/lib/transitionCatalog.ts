/** Timeline / export wire transition kinds (Pack 0 + Pack 1). */
export type TransitionType =
  | "crossDissolve"
  | "dipToBlack"
  | "wipeLeft"
  | "wipeRight"
  | "wipeUp"
  | "wipeDown"
  | "irisOpen";

export type TransitionCatalogEntry = {
  type: TransitionType;
  label: string;
  /** Short label on the timeline fade block. */
  shortLabel: string;
  description: string;
};

export const TRANSITION_CATALOG: readonly TransitionCatalogEntry[] = [
  {
    type: "crossDissolve",
    label: "Cross dissolve",
    shortLabel: "Fade",
    description: "Opacity blend at the cut; audio crossfades on export.",
  },
  {
    type: "dipToBlack",
    label: "Dip to black",
    shortLabel: "Dip",
    description: "Fade through black; audio fades out then in on export.",
  },
  {
    type: "wipeLeft",
    label: "Wipe left",
    shortLabel: "W←",
    description: "Linear wipe revealing the incoming clip from the right.",
  },
  {
    type: "wipeRight",
    label: "Wipe right",
    shortLabel: "W→",
    description: "Linear wipe revealing the incoming clip from the left.",
  },
  {
    type: "wipeUp",
    label: "Wipe up",
    shortLabel: "W↑",
    description: "Linear wipe revealing the incoming clip from below.",
  },
  {
    type: "wipeDown",
    label: "Wipe down",
    shortLabel: "W↓",
    description: "Linear wipe revealing the incoming clip from above.",
  },
  {
    type: "irisOpen",
    label: "Iris open",
    shortLabel: "Iris",
    description: "Circular iris revealing the incoming clip from the center.",
  },
] as const;

const catalogByType = new Map(TRANSITION_CATALOG.map((e) => [e.type, e]));

export function transitionCatalogEntry(type: TransitionType): TransitionCatalogEntry {
  return catalogByType.get(type) ?? catalogByType.get("crossDissolve")!;
}

export function isTransitionType(raw: string): raw is TransitionType {
  return catalogByType.has(raw as TransitionType);
}
