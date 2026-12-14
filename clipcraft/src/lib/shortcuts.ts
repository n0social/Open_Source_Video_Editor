import { shouldBlockGlobalShortcuts } from "./keyboard";
import type { DeleteMode } from "../types";

/** J/L multi-tap speed steps (Premiere-style shuttle). */
export const SHUTTLE_SPEED_STEPS = [1, 2, 4, 8] as const;

export type ShortcutCategory = "Transport" | "Editing" | "Source" | "Project" | "Help";

export type ShortcutEntry = {
  id: string;
  category: ShortcutCategory;
  label: string;
  /** Display tokens for Windows/Linux. */
  keysWin: string[];
  /** Display tokens for macOS (defaults to keysWin). */
  keysMac?: string[];
};

const mod = "Mod";

export const SHORTCUT_CATALOG: ShortcutEntry[] = [
  { id: "play-pause", category: "Transport", label: "Play / pause", keysWin: ["Space"] },
  { id: "shuttle-reverse", category: "Transport", label: "Shuttle reverse (tap for faster)", keysWin: ["J"] },
  { id: "shuttle-pause", category: "Transport", label: "Shuttle stop", keysWin: ["K"] },
  { id: "shuttle-forward", category: "Transport", label: "Shuttle forward (tap for faster)", keysWin: ["L"] },
  { id: "frame-back", category: "Transport", label: "Step back one frame", keysWin: ["←"] },
  {
    id: "frame-back-5",
    category: "Transport",
    label: "Step back five frames",
    keysWin: ["Shift", "←"],
  },
  { id: "frame-forward", category: "Transport", label: "Step forward one frame", keysWin: ["→"] },
  {
    id: "frame-forward-5",
    category: "Transport",
    label: "Step forward five frames",
    keysWin: ["Shift", "→"],
  },
  { id: "seq-start", category: "Transport", label: "Go to sequence / clip start", keysWin: ["Home"] },
  { id: "seq-end", category: "Transport", label: "Go to sequence / clip end", keysWin: ["End"] },
  {
    id: "add-marker",
    category: "Editing",
    label: "Add sequence marker at playhead",
    keysWin: ["M"],
  },
  {
    id: "marker-next",
    category: "Editing",
    label: "Go to next sequence marker",
    keysWin: [mod, "Alt", "→"],
    keysMac: ["⌘", "⌥", "→"],
  },
  {
    id: "marker-prev",
    category: "Editing",
    label: "Go to previous sequence marker",
    keysWin: [mod, "Alt", "←"],
    keysMac: ["⌘", "⌥", "←"],
  },
  {
    id: "seq-mark-in",
    category: "Editing",
    label: "Set sequence export in (program monitor)",
    keysWin: ["I"],
  },
  {
    id: "seq-mark-out",
    category: "Editing",
    label: "Set sequence export out (program monitor)",
    keysWin: ["O"],
  },
  {
    id: "clear-export-range",
    category: "Editing",
    label: "Clear sequence export in/out",
    keysWin: ["Alt", "X"],
    keysMac: ["⌥", "X"],
  },
  { id: "slice", category: "Editing", label: "Slice at playhead", keysWin: ["C"] },
  { id: "toggle-snap", category: "Editing", label: "Toggle timeline snap", keysWin: ["S"] },
  { id: "hand-tool", category: "Editing", label: "Hand tool (pan)", keysWin: ["H"] },
  {
    id: "ripple-trim-tool",
    category: "Editing",
    label: "Ripple trim tool",
    keysWin: ["B"],
  },
  {
    id: "rolling-trim-tool",
    category: "Editing",
    label: "Rolling edit tool",
    keysWin: ["N"],
  },
  {
    id: "slip-trim-tool",
    category: "Editing",
    label: "Slip edit tool",
    keysWin: ["Y"],
  },
  {
    id: "slide-trim-tool",
    category: "Editing",
    label: "Slide edit tool",
    keysWin: ["U"],
  },
  {
    id: "extend-to-playhead",
    category: "Editing",
    label: "Extend clip edge to playhead",
    keysWin: ["E"],
  },
  {
    id: "lift-delete",
    category: "Editing",
    label: "Lift delete (default)",
    keysWin: ["Delete"],
    keysMac: ["⌫"],
  },
  {
    id: "ripple-delete",
    category: "Editing",
    label: "Ripple delete",
    keysWin: ["Shift", "Delete"],
    keysMac: ["Shift", "⌫"],
  },
  { id: "undo", category: "Editing", label: "Undo", keysWin: [mod, "Z"], keysMac: ["⌘", "Z"] },
  {
    id: "redo",
    category: "Editing",
    label: "Redo",
    keysWin: [mod, "Shift", "Z"],
    keysMac: ["⌘", "Shift", "Z"],
  },
  { id: "mark-in", category: "Source", label: "Mark in (source monitor)", keysWin: ["I"] },
  { id: "mark-out", category: "Source", label: "Mark out (source monitor)", keysWin: ["O"] },
  { id: "insert", category: "Source", label: "Insert source at playhead", keysWin: [","] },
  { id: "overwrite", category: "Source", label: "Overwrite source at playhead", keysWin: ["."] },
  {
    id: "ripple-overwrite",
    category: "Source",
    label: "Ripple overwrite clip at playhead",
    keysWin: ["Shift", "."],
  },
  {
    id: "replace-clip",
    category: "Source",
    label: "Replace selected clip from source",
    keysWin: ["Shift", "R"],
  },
  {
    id: "import-timeline",
    category: "Project",
    label: "Import to timeline",
    keysWin: [mod, "I"],
    keysMac: ["⌘", "I"],
  },
  {
    id: "import-bin",
    category: "Project",
    label: "Import to media bin only",
    keysWin: [mod, "M"],
    keysMac: ["⌘", "M"],
  },
  {
    id: "open-project",
    category: "Project",
    label: "Open project",
    keysWin: [mod, "O"],
    keysMac: ["⌘", "O"],
  },
  {
    id: "save-project",
    category: "Project",
    label: "Save project (.prj on disk)",
    keysWin: [mod, "S"],
    keysMac: ["⌘", "S"],
  },
  {
    id: "save-as",
    category: "Project",
    label: "Save project as…",
    keysWin: [mod, "Shift", "S"],
    keysMac: ["⌘", "Shift", "S"],
  },
  {
    id: "shortcuts-help",
    category: "Help",
    label: "Keyboard shortcuts",
    keysWin: ["?"],
  },
];

export function displayKeys(entry: ShortcutEntry, platformMac: boolean): string[] {
  const raw = platformMac && entry.keysMac ? entry.keysMac : entry.keysWin;
  return raw.map((k) => (k === mod ? (platformMac ? "⌘" : "Ctrl") : k));
}

export function shortcutsByCategory(): Map<ShortcutCategory, ShortcutEntry[]> {
  const map = new Map<ShortcutCategory, ShortcutEntry[]>();
  for (const entry of SHORTCUT_CATALOG) {
    const list = map.get(entry.category) ?? [];
    list.push(entry);
    map.set(entry.category, list);
  }
  return map;
}

function isMod(e: KeyboardEvent): boolean {
  return e.metaKey || e.ctrlKey;
}

export type EditorShortcutActions = {
  toggleProgramPlay: () => void;
  toggleSourcePlay: () => void;
  shuttleProgram: (key: "j" | "k" | "l") => void;
  shuttleSource: (key: "j" | "k" | "l") => void;
  stepProgramFrames: (deltaFrames: number) => void;
  stepSourceFrames: (deltaFrames: number) => void;
  goProgramStart: () => void;
  goProgramEnd: () => void;
  goSourceStart: () => void;
  goSourceEnd: () => void;
  splitAtPlayhead: () => void;
  canSplit: boolean;
  toggleSnap: () => void;
  setTimelineTool: (
    tool: "select" | "hand" | "razor" | "ripple" | "rolling" | "slip" | "slide",
  ) => void;
  extendClipToPlayhead: () => void;
  canExtendClip: boolean;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  deleteSelection: (mode: DeleteMode) => void;
  canDeleteSelection: boolean;
  defaultDeleteMode: DeleteMode;
  setSourceMarkIn: () => void;
  setSourceMarkOut: () => void;
  insertSource: () => void;
  overwriteSource: () => void;
  rippleOverwriteSource: () => void;
  placeSourceOnV2: () => void;
  canPlaceSourceOnV2: boolean;
  addTextOnV2: () => void;
  replaceSourceInSelection: () => void;
  canReplaceSource: boolean;
  openImportTimeline: () => void;
  openImportBin: () => void;
  openProject: () => void;
  saveProject: () => void;
  saveProjectAs: () => void;
  toggleShortcutOverlay: () => void;
  addSequenceMarker: () => void;
  canAddSequenceMarker: boolean;
  goToNextMarker: () => void;
  goToPrevMarker: () => void;
  hasSequenceMarkers: boolean;
  setSequenceExportIn: () => void;
  setSequenceExportOut: () => void;
  clearSequenceExportRange: () => void;
  canSetSequenceExportRange: boolean;
  deleteSelectedMarker: () => void;
  canDeleteSelectedMarker: boolean;
};

export type EditorShortcutContext = {
  activeMonitor: "program" | "source";
  programDuration: number;
  sourceDuration: number;
  hasSourceAsset: boolean;
  programIsPlaying: boolean;
  sourceIsPlaying: boolean;
  blockForModal: boolean;
};

/**
 * Handle one keydown for global editor shortcuts. Returns true when the event was consumed.
 */
export function handleEditorShortcutKey(
  e: KeyboardEvent,
  ctx: EditorShortcutContext,
  actions: EditorShortcutActions,
): boolean {
  if (ctx.blockForModal) return false;
  if (shouldBlockGlobalShortcuts(e.target)) return false;

  const key = e.key;
  const lower = key.length === 1 ? key.toLowerCase() : key;

  if (key === "?" || (key === "/" && e.shiftKey)) {
    e.preventDefault();
    actions.toggleShortcutOverlay();
    return true;
  }

  if (isMod(e) && lower === "i") {
    e.preventDefault();
    actions.openImportTimeline();
    return true;
  }
  if (isMod(e) && lower === "m") {
    e.preventDefault();
    actions.openImportBin();
    return true;
  }
  if (isMod(e) && lower === "o") {
    e.preventDefault();
    actions.openProject();
    return true;
  }
  if (isMod(e) && lower === "s") {
    e.preventDefault();
    if (e.shiftKey) actions.saveProjectAs();
    else actions.saveProject();
    return true;
  }

  if (isMod(e) && lower === "z") {
    e.preventDefault();
    if (e.shiftKey) {
      if (actions.canRedo) actions.redo();
    } else if (actions.canUndo) {
      actions.undo();
    }
    return true;
  }

  if (!isMod(e) && !e.altKey && lower === "s") {
    e.preventDefault();
    actions.toggleSnap();
    return true;
  }

  if (!isMod(e) && !e.altKey && lower === "h") {
    e.preventDefault();
    actions.setTimelineTool("hand");
    return true;
  }

  if (!isMod(e) && !e.altKey && lower === "b") {
    e.preventDefault();
    actions.setTimelineTool("ripple");
    return true;
  }

  if (!isMod(e) && !e.altKey && lower === "n") {
    e.preventDefault();
    actions.setTimelineTool("rolling");
    return true;
  }

  if (!isMod(e) && !e.altKey && lower === "y") {
    e.preventDefault();
    actions.setTimelineTool("slip");
    return true;
  }

  if (!isMod(e) && !e.altKey && lower === "u") {
    e.preventDefault();
    actions.setTimelineTool("slide");
    return true;
  }

  if (!isMod(e) && !e.altKey && lower === "e") {
    if (actions.canExtendClip && ctx.activeMonitor === "program") {
      e.preventDefault();
      actions.extendClipToPlayhead();
      return true;
    }
    return false;
  }

  if (!isMod(e) && !e.altKey && lower === "v") {
    e.preventDefault();
    actions.setTimelineTool("select");
    return true;
  }

  if (!isMod(e) && !e.altKey && (key === "Delete" || key === "Backspace")) {
    if (actions.canDeleteSelectedMarker) {
      e.preventDefault();
      actions.deleteSelectedMarker();
      return true;
    }
    if (actions.canDeleteSelection) {
      e.preventDefault();
      const mode: DeleteMode = e.shiftKey ? "ripple" : actions.defaultDeleteMode;
      actions.deleteSelection(mode);
      return true;
    }
    return false;
  }

  if (!isMod(e) && !e.altKey && lower === "m") {
    if (actions.canAddSequenceMarker && ctx.activeMonitor === "program" && ctx.programDuration > 0) {
      e.preventDefault();
      actions.addSequenceMarker();
      return true;
    }
    return false;
  }

  if (isMod(e) && e.altKey && key === "ArrowRight") {
    if (actions.hasSequenceMarkers && ctx.activeMonitor === "program") {
      e.preventDefault();
      actions.goToNextMarker();
      return true;
    }
    return false;
  }

  if (isMod(e) && e.altKey && key === "ArrowLeft") {
    if (actions.hasSequenceMarkers && ctx.activeMonitor === "program") {
      e.preventDefault();
      actions.goToPrevMarker();
      return true;
    }
    return false;
  }

  if (!isMod(e) && e.altKey && lower === "x") {
    if (actions.canSetSequenceExportRange && ctx.activeMonitor === "program") {
      e.preventDefault();
      actions.clearSequenceExportRange();
      return true;
    }
    return false;
  }

  if (!isMod(e) && !e.altKey && lower === "c") {
    if (actions.canSplit) {
      e.preventDefault();
      actions.splitAtPlayhead();
      return true;
    }
    return false;
  }

  if (key === " " && ctx.activeMonitor === "program" && ctx.programDuration > 0) {
    e.preventDefault();
    actions.toggleProgramPlay();
    return true;
  }
  if (key === " " && ctx.activeMonitor === "source" && ctx.hasSourceAsset) {
    e.preventDefault();
    actions.toggleSourcePlay();
    return true;
  }

  if (!isMod(e) && !e.altKey) {
    if (ctx.activeMonitor === "program" && ctx.programDuration > 0) {
      if (lower === "i" && actions.canSetSequenceExportRange) {
        e.preventDefault();
        actions.setSequenceExportIn();
        return true;
      }
      if (lower === "o" && actions.canSetSequenceExportRange) {
        e.preventDefault();
        actions.setSequenceExportOut();
        return true;
      }
    }
  }

  if (ctx.hasSourceAsset && !isMod(e) && !e.altKey) {
    if (ctx.activeMonitor === "source") {
      if (lower === "i") {
        e.preventDefault();
        actions.setSourceMarkIn();
        return true;
      }
      if (lower === "o") {
        e.preventDefault();
        actions.setSourceMarkOut();
        return true;
      }
    }
    if (ctx.activeMonitor === "source" || ctx.activeMonitor === "program") {
      if (key === ",") {
        e.preventDefault();
        actions.insertSource();
        return true;
      }
      if (key === "." && !e.shiftKey) {
        e.preventDefault();
        actions.overwriteSource();
        return true;
      }
      if (key === "." && e.shiftKey) {
        e.preventDefault();
        actions.rippleOverwriteSource();
        return true;
      }
      if (key === "'" && actions.canPlaceSourceOnV2) {
        e.preventDefault();
        actions.placeSourceOnV2();
        return true;
      }
    }
  }

  if (isMod(e) && lower === "t" && !e.shiftKey) {
    e.preventDefault();
    actions.addTextOnV2();
    return true;
  }

  if (
    ctx.hasSourceAsset &&
    !isMod(e) &&
    !e.altKey &&
    e.shiftKey &&
    lower === "r" &&
    actions.canReplaceSource
  ) {
    e.preventDefault();
    actions.replaceSourceInSelection();
    return true;
  }

  if (!isMod(e) && !e.altKey) {
    if (lower === "j" || lower === "k" || lower === "l") {
      e.preventDefault();
      const shuttleKey = lower as "j" | "k" | "l";
      if (ctx.activeMonitor === "source" && ctx.hasSourceAsset) {
        actions.shuttleSource(shuttleKey);
      } else if (ctx.programDuration > 0) {
        actions.shuttleProgram(shuttleKey);
      }
      return true;
    }

    if (key === "ArrowLeft" || key === "ArrowRight") {
      const frames = e.shiftKey ? 5 : 1;
      const delta = key === "ArrowLeft" ? -frames : frames;
      if (ctx.activeMonitor === "source" && ctx.hasSourceAsset) {
        e.preventDefault();
        actions.stepSourceFrames(delta);
        return true;
      }
      if (ctx.programDuration > 0) {
        e.preventDefault();
        actions.stepProgramFrames(delta);
        return true;
      }
    }

    if (key === "Home") {
      if (ctx.activeMonitor === "source" && ctx.hasSourceAsset) {
        e.preventDefault();
        actions.goSourceStart();
        return true;
      }
      if (ctx.programDuration > 0) {
        e.preventDefault();
        actions.goProgramStart();
        return true;
      }
    }

    if (key === "End") {
      if (ctx.activeMonitor === "source" && ctx.hasSourceAsset) {
        e.preventDefault();
        actions.goSourceEnd();
        return true;
      }
      if (ctx.programDuration > 0) {
        e.preventDefault();
        actions.goProgramEnd();
        return true;
      }
    }
  }

  return false;
}