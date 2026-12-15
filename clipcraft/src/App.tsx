import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import "./App.css";
import { EditorLayout } from "./components/layout/EditorLayout";
import { InspectorPanel, type InspectorTab } from "./components/layout/InspectorPanel";
import { MediaBinPanel } from "./components/layout/MediaBinPanel";
import { ProgramMonitor } from "./components/layout/ProgramMonitor";
import { StatusBar } from "./components/layout/StatusBar";
import { TimelineChrome } from "./components/layout/TimelineChrome";
import { TopBar } from "./components/layout/TopBar";
import { SourceMonitor } from "./components/layout/SourceMonitor";
import { prefetchAudioPeaks } from "./hooks/useAudioPeaks";
import { useClipThumbnails } from "./hooks/useClipThumbnails";
import { useEditor } from "./hooks/useEditor";
import { formatExportError } from "./lib/exportError";
import { ShortcutOverlay } from "./components/ShortcutOverlay";
import { AboutDialog } from "./components/AboutDialog";
import { SettingsDialog } from "./components/SettingsDialog";
import { WelcomeScreen } from "./components/WelcomeScreen";
import { UnsavedChangesDialog } from "./components/UnsavedChangesDialog";
import { SaveBeforeExportDialog } from "./components/SaveBeforeExportDialog";
import { RelinkMediaDialog } from "./components/RelinkMediaDialog";
import { RecoveryRestoreDialog } from "./components/RecoveryRestoreDialog";
import {
  defaultExportSavePath,
  markExportSessionEnded,
  markExportSessionStarted,
  readExportDefaults,
  rememberLastExportPath,
  writeExportDefaults,
} from "./lib/exportPrefs";
import { FAQ_BLOB_URL } from "./lib/repoLinks";
import { openInSystemBrowser } from "./lib/openExternal";
import {
  loadRecentProjects,
  openRecentProjectFile,
  recordRecentProject,
  type RecentProjectEntry,
} from "./lib/recentProjects";
import {
  displayProjectTitle,
  titleAfterSave,
} from "./lib/projectTitle";
import { APP_VERSION_LABEL } from "./lib/appVersion";
import { handleEditorShortcutKey, type EditorShortcutActions } from "./lib/shortcuts";
import {
  clearRecoverySnapshot,
  loadRecoveryOffer,
  loadRecoveryProject,
  writeRecoverySnapshot,
  type RecoveryOffer,
} from "./lib/autosaveRecovery";
import { relinkAssetToPath } from "./lib/mediaRelink";
import {
  autosaveIntervalMsFromMinutes,
  readAutosaveIntervalMinutes,
  recordProjectDiskSave,
  type AutosaveIntervalMinutes,
} from "./lib/projectSavePrefs";
import {
  findMissingAssets,
  openProjectFromDialog,
  saveProject,
  saveProjectAs,
  type LoadedProject,
  type ProjectIoContext,
} from "./lib/project-io";
import {
  findOfflinePathsOnTimeline,
  formatOfflineExportBlockMessage,
} from "./lib/offlineMedia";
import { frameRatesDiffer } from "./lib/clipTransformPreview";
import { programFitFromSequence, safeMarginsFromSequence } from "./lib/sequenceSettings";
import { defaultProjectSnapshot, type OseprojSequence } from "./oseproj";
import { readDefaultDeleteMode, writeDefaultDeleteMode } from "./lib/editorPrefs";
import type { ClipAudioMix } from "./lib/audioLevels";
import { youtubeChaptersText } from "./lib/exportChapters";
import { canExportTimeline } from "./lib/exportBuild";
import {
  captureExportRangeSnapshot,
  exportRangeSnapshotChanged,
  type ExportRangeSnapshot,
} from "./lib/exportRangeSnapshot";
import { effectiveExportRange } from "./lib/sequenceMarkers";
import { isTimelineClip, timelineClipsOnly } from "./lib/timelineTrack";
import { findClipTrack } from "./lib/v2Track";
import { isA1Clip } from "./lib/a1Track";
import { A1_EFFECTS_SCHEMA_VERSION, type A1AudioEffectStub } from "./clip-schema";
import { normalizeA1AudioEffects } from "./lib/a1AudioEffects";
import { createPack1Effect, normalizeClipEffects } from "./lib/clipEffects";
import { timelineDurationForClip } from "./lib/clipSpeed";
import { canSplitAtTime } from "./lib/time";
import {
  exportTimeline,
  writeTextFile,
  getFfmpegVersion,
  isTauri,
  onExportFinished,
  onExportProgress,
  onExportStarted,
  pickExportPath,
  pickMediaFiles,
  pickRelinkMediaFile,
  probeMedia,
} from "./lib/tauri";
import type { DeleteMode, ExportProgress, ExportQuality, MediaAsset } from "./types";


const EXPORT_QUALITY_HINT: Record<ExportQuality, string> = {
  high: "CRF 18 — best quality, slower encode; keeps source resolution.",
  balanced: "CRF 23 — recommended for most uploads; keeps source resolution.",
  compact: "CRF 28 — smaller file; video scaled to max 1280px width (≈720p cap).",
};

const IMPORT_FORMATS_HINT =
  "MP4, MOV, MKV, WebM, AVI, and M4V. Files stay on disk — nothing is uploaded.";

type ImportDestination = "timeline" | "bin";

function basename(path: string): string {
  const parts = path.split(/[/\\]/);
  return parts[parts.length - 1] || path;
}

type BannerKind = "info" | "success" | "error";
type BannerState = { message: string; kind: BannerKind; revealPath?: string };
type AppPhase = "welcome" | "editor";

type PendingExit =
  | { kind: "welcome" }
  | { kind: "open-project" }
  | { kind: "open-recent"; path: string }
  | { kind: "close-app" };

type PendingExportAction = "open-dialog" | "run-export";

async function destroyAppWindow(): Promise<void> {
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  await getCurrentWindow().destroy();
}

export default function App() {
  const {
    state,
    dispatch,
    duration,
    sourceAsset,
    sourceDuration,
    selectedClip,
    selectedTextClip,
    selectedA1Clip,
    selectedGap,
    canEditClip,
    canEditTimelineSelection,
    transitions,
    selectedTransition,
    canEditTransitions,
    playheadContext,
    transitionBlend,
    programOverlayContext,
    a1PlayheadContext,
    setPlaying,
    setSourcePlaying,
    shuttleProgram,
    shuttleSource,
    stepPlayheadFrames,
    stepSourceFrames,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useEditor();
  const selectedClipOnV2 = useMemo(
    () =>
      selectedClip
        ? findClipTrack(selectedClip.id, state.clips, state.v2Clips) === "v2"
        : false,
    [selectedClip, state.clips, state.v2Clips],
  );
  const selectedA1SourceDuration = useMemo(() => {
    if (!selectedA1Clip) return undefined;
    return state.assets.find((a) => a.id === selectedA1Clip.assetId)?.duration;
  }, [selectedA1Clip, state.assets]);
  const canEditA1Clip = Boolean(
    canEditTimelineSelection &&
      selectedA1Clip &&
      selectedA1Clip.linkState !== "linked",
  );
  const canUseCropTool = Boolean(canEditClip && selectedClip);

  const openCropForSelectedClip = useCallback(() => {
    if (!selectedClip || !canEditClip) return;
    dispatch({ type: "SET_ACTIVE_MONITOR", monitor: "program" });
    setInspectorTab("effects");
    const effects = normalizeClipEffects(selectedClip.effects);
    const hasCrop = effects.some((e) => e.kind === "crop" && e.enabled !== false);
    if (!hasCrop) {
      dispatch({
        type: "UPDATE_CLIP",
        id: selectedClip.id,
        patch: { effects: [...effects, createPack1Effect("crop")] },
      });
    }
    setEffectsCropFocusToken((t) => t + 1);
  }, [canEditClip, dispatch, selectedClip]);

  useEffect(() => {
    for (const item of state.a1Clips) {
      if (!isA1Clip(item)) continue;
      const asset = state.assets.find((a) => a.id === item.assetId);
      if (asset?.path) prefetchAudioPeaks(asset.path);
    }
    for (const track of [state.clips, state.v2Clips]) {
      for (const item of track) {
        if (!isTimelineClip(item)) continue;
        const asset = state.assets.find((a) => a.id === item.assetId);
        if (asset?.hasAudio && asset.path) prefetchAudioPeaks(asset.path);
      }
    }
  }, [state.a1Clips, state.assets, state.clips, state.v2Clips]);

  const clipThumbnails = useClipThumbnails(state.assets);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("edit");
  const [effectsCropFocusToken, setEffectsCropFocusToken] = useState(0);
  const [quality, setQuality] = useState<ExportQuality>("balanced");
  const [exportNormalizePeak, setExportNormalizePeak] = useState(false);
  const [exportWriteChapters, setExportWriteChapters] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const exportRangeOpenSnapshotRef = useRef<ExportRangeSnapshot | null>(null);
  const [exportRangeStaleAck, setExportRangeStaleAck] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importDestination, setImportDestination] = useState<ImportDestination>("timeline");
  const [mediaSearch, setMediaSearch] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [lastExportSummary, setLastExportSummary] = useState<string | null>(null);
  const [settingsDialogOpen, setSettingsDialogOpen] = useState(false);
  const [aboutDialogOpen, setAboutDialogOpen] = useState(false);
  const [autosaveIntervalMinutes, setAutosaveIntervalMinutes] =
    useState<AutosaveIntervalMinutes>(2);
  const [ffmpegLabel, setFfmpegLabel] = useState("Checking FFmpeg…");
  const [banner, setBanner] = useState<BannerState | null>(null);
  const [projectPath, setProjectPath] = useState<string | null>(null);
  const [defaultDeleteMode, setDefaultDeleteMode] = useState<DeleteMode>(() => readDefaultDeleteMode());
  const [projectTitle, setProjectTitle] = useState(() => defaultProjectSnapshot().title);
  const [projectSequence, setProjectSequence] = useState<OseprojSequence>(
    () => defaultProjectSnapshot().sequence,
  );
  const [projectDirty, setProjectDirty] = useState(false);
  const [shortcutOverlayOpen, setShortcutOverlayOpen] = useState(false);
  const [appPhase, setAppPhase] = useState<AppPhase>("welcome");
  const [recentProjects, setRecentProjects] = useState<RecentProjectEntry[]>([]);
  const [unsavedDialogOpen, setUnsavedDialogOpen] = useState(false);
  const [unsavedSaving, setUnsavedSaving] = useState(false);
  const [saveBeforeExportOpen, setSaveBeforeExportOpen] = useState(false);
  const [saveBeforeExportSaving, setSaveBeforeExportSaving] = useState(false);
  const pendingExitRef = useRef<PendingExit | null>(null);
  const pendingExportRef = useRef<PendingExportAction | null>(null);
  const appPhaseRef = useRef(appPhase);
  const projectDirtyRef = useRef(projectDirty);
  const projectHydratingRef = useRef(false);
  const projectIoContextRef = useRef<ProjectIoContext | null>(null);
  const exportingRef = useRef(false);
  const [relinkMissing, setRelinkMissing] = useState<MediaAsset[]>([]);
  const [relinkDialogOpen, setRelinkDialogOpen] = useState(false);
  const [relinkBusyId, setRelinkBusyId] = useState<string | null>(null);
  const [offlineAssetIds, setOfflineAssetIds] = useState<ReadonlySet<string>>(() => new Set());
  const [recoveryOffer, setRecoveryOffer] = useState<RecoveryOffer | null>(null);
  const [recoveryDialogOpen, setRecoveryDialogOpen] = useState(false);
  const [recoveryRestoring, setRecoveryRestoring] = useState(false);
  appPhaseRef.current = appPhase;
  projectDirtyRef.current = projectDirty;
  exportingRef.current = exporting;

  const projectIoContext: ProjectIoContext = useMemo(
    () => ({
      title: projectTitle,
      sequence: projectSequence,
      assets: state.assets,
      clips: state.clips,
      v2Clips: state.v2Clips,
      videoTrackFlags: state.videoTrackFlags,
      a1Clips: state.a1Clips,
      a1Solo: state.a1Solo,
      transitions: state.transitions,
      markers: state.markers,
      exportRange: state.exportRange,
      projectPath,
    }),
    [
      projectTitle,
      projectSequence,
      state.assets,
      state.clips,
      state.v2Clips,
      state.videoTrackFlags,
      state.a1Clips,
      state.a1Solo,
      state.transitions,
      state.markers,
      state.exportRange,
      projectPath,
    ],
  );

  projectIoContextRef.current = projectIoContext;

  useEffect(() => {
    if (projectHydratingRef.current) {
      projectHydratingRef.current = false;
      return;
    }
    setProjectDirty(true);
  }, [
    state.assets,
    state.clips,
    state.v2Clips,
    state.videoTrackFlags,
    state.a1Clips,
    state.a1Solo,
    state.transitions,
    state.markers,
    state.exportRange,
  ]);

  useEffect(() => {
    dispatch({ type: "SET_SEQUENCE_FPS", fps: projectSequence.fps });
  }, [dispatch, projectSequence.fps]);

  const showBanner = useCallback(
    (message: string, kind: BannerKind = "info", revealPath?: string) => {
      setBanner(revealPath ? { message, kind, revealPath } : { message, kind });
    },
    [],
  );

  const refreshOfflineBinAssets = useCallback(async () => {
    if (!isTauri() || state.assets.length === 0) {
      setOfflineAssetIds(new Set());
      return;
    }
    const missing = await findMissingAssets(state.assets);
    setOfflineAssetIds(new Set(missing.map((a) => a.id)));
  }, [state.assets]);

  useEffect(() => {
    void refreshOfflineBinAssets();
  }, [refreshOfflineBinAssets]);

  const refreshRecentProjects = useCallback(async () => {
    if (!isTauri()) return;
    setRecentProjects(await loadRecentProjects());
  }, []);

  useEffect(() => {
    if (appPhase === "welcome") void refreshRecentProjects();
  }, [appPhase, refreshRecentProjects]);

  useEffect(() => {
    if (!isTauri()) return;
    void readAutosaveIntervalMinutes().then(setAutosaveIntervalMinutes);
    void readExportDefaults().then((defaults) => {
      setQuality(defaults.quality);
      setExportNormalizePeak(defaults.normalizePeak);
      setExportWriteChapters(defaults.writeChapters);
    });
  }, []);

  useEffect(() => {
    if (appPhase !== "welcome" || !isTauri()) return;
    void loadRecoveryOffer().then((offer) => {
      if (offer) {
        setRecoveryOffer(offer);
        setRecoveryDialogOpen(true);
      }
    });
  }, [appPhase]);

  useEffect(() => {
    if (!isTauri() || appPhase !== "editor") return;
    const intervalMs = autosaveIntervalMsFromMinutes(autosaveIntervalMinutes);
    if (intervalMs == null) return;
    const id = window.setInterval(() => {
      if (exportingRef.current) return;
      if (!projectDirtyRef.current || !projectIoContextRef.current) return;
      void writeRecoverySnapshot(projectIoContextRef.current);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [appPhase, autosaveIntervalMinutes]);

  useEffect(() => {
    if (!isTauri()) return;
    let unlisten: UnlistenFn | undefined;
    void listen("app-close-requested", () => {
      if (appPhaseRef.current === "welcome") {
        void destroyAppWindow();
        return;
      }
      if (projectDirtyRef.current) {
        pendingExitRef.current = { kind: "close-app" };
        setUnsavedDialogOpen(true);
        return;
      }
      void destroyAppWindow();
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      void unlisten?.();
    };
  }, []);

  useEffect(() => {
    void getFfmpegVersion().then((v) => setFfmpegLabel(v));
    if (!isTauri()) {
      showBanner(
        "Browser preview only — run the desktop app (npm run tauri dev) for import, export, and offline editing.",
        "info",
      );
    }
  }, [showBanner]);

  const runImport = useCallback(
    async (appendToTimeline: boolean) => {
      if (!isTauri()) {
        showBanner("Import requires the RenderEdit Studio desktop app.", "error");
        return;
      }
      try {
        const paths = await pickMediaFiles();
        if (paths.length === 0) return;
        let imported = 0;
        for (const path of paths) {
          const probe = await probeMedia(path);
          const asset: MediaAsset = {
            id: crypto.randomUUID(),
            path,
            name: basename(path),
            duration: probe.duration_secs,
            width: probe.width,
            height: probe.height,
            sourceFps: probe.video_fps,
            rotationDeg: probe.rotation_deg,
            hasAudio: probe.has_audio,
            hasVideo: probe.has_video,
          };
          if (frameRatesDiffer(asset.sourceFps, projectSequence.fps)) {
            showBanner(
              `"${asset.name}" is ~${asset.sourceFps?.toFixed(2)} fps; sequence is ${projectSequence.fps} fps. RenderEdit Studio uses sequence fps on export (conform).`,
              "info",
            );
          }
          dispatch({ type: "ADD_ASSET", asset });
          if (appendToTimeline) {
            dispatch({
              type: "PLACE_ASSET_ON_TIMELINE",
              assetId: asset.id,
              mode: "append",
            });
          }
          imported += 1;
        }
        const where = appendToTimeline ? "timeline" : "bin";
        showBanner(
          `Imported ${imported} file${imported === 1 ? "" : "s"} to ${where}.`,
          "success",
        );
      } catch (err) {
        showBanner(err instanceof Error ? err.message : String(err), "error");
      }
    },
    [dispatch, projectSequence.fps, showBanner],
  );

  const openImportDialog = useCallback(
    (destination: ImportDestination = "timeline") => {
      if (!isTauri()) {
        showBanner("Import requires the RenderEdit Studio desktop app.", "error");
        return;
      }
      setImportDestination(destination);
      setImportDialogOpen(true);
    },
    [showBanner],
  );

  const confirmImport = useCallback(() => {
    setImportDialogOpen(false);
    void runImport(importDestination === "timeline");
  }, [importDestination, runImport]);

  const importClips = useCallback(() => openImportDialog("timeline"), [openImportDialog]);
  const importToBinOnly = useCallback(() => openImportDialog("bin"), [openImportDialog]);

  const runExportCore = useCallback(async () => {
    if (!isTauri()) {
      showBanner("Export requires the RenderEdit Studio desktop app.", "error");
      return;
    }
    if (!canExportTimeline(state.clips, state.a1Clips)) {
      showBanner("Add at least one video or A1 audio clip before exporting.", "error");
      return;
    }
    const rangeStale = exportRangeSnapshotChanged(
      exportRangeOpenSnapshotRef.current,
      state.exportRange,
      duration,
    );
    if (rangeStale && !exportRangeStaleAck) {
      setExportRangeStaleAck(true);
      return;
    }
    const exportDefaultPath = await defaultExportSavePath();
    const output = await pickExportPath(exportDefaultPath);
    if (!output) return;

    setExportDialogOpen(false);
    exportRangeOpenSnapshotRef.current = null;
    setExportRangeStaleAck(false);
    setExporting(true);
    setExportStatus("Starting export…");
    await markExportSessionStarted();

    let sawExportFinished = false;
    const [unlistenProgress, unlistenStarted, unlistenFinished] = await Promise.all([
      onExportProgress((p: ExportProgress) => {
        setExportStatus(p.message);
      }),
      onExportStarted((p) => {
        setExportStatus(
          `Exporting ${p.clip_count} clip${p.clip_count === 1 ? "" : "s"} (${p.quality})…`,
        );
      }),
      onExportFinished((p) => {
        sawExportFinished = true;
        const fileLabel = basename(p.output_path);
        const summary = `Export finished — ${fileLabel}`;
        setExportStatus(summary);
        setLastExportSummary(summary);
        void rememberLastExportPath(p.output_path);
        void writeExportDefaults({
          quality,
          normalizePeak: exportNormalizePeak,
          writeChapters: exportWriteChapters,
        });
        showBanner(
          `Export finished. Your video was saved to ${p.output_path}`,
          "success",
          p.output_path,
        );
      }),
    ]);

    const range = effectiveExportRange(state.exportRange, duration);
    try {
      await exportTimeline(
        state.clips,
        state.a1Clips,
        output,
        quality,
        {
          width: projectSequence.width,
          height: projectSequence.height,
          fps: projectSequence.fps,
        },
        {
          normalizePeak: exportNormalizePeak,
          transitions: state.transitions,
          v2Track: state.v2Clips,
          v2Visible: !state.videoTrackFlags.v2Hidden,
          rangeStartSecs: range?.start ?? null,
          rangeEndSecs: range?.end ?? null,
        },
      );
      if (exportWriteChapters && state.markers.length > 0) {
        const chapterPath = output.replace(/\.[^.]+$/, "") + "_chapters.txt";
        await writeTextFile(chapterPath, youtubeChaptersText(state.markers));
      }
      if (!sawExportFinished) {
        const fileLabel = basename(output);
        const summary = `Export finished — ${fileLabel}`;
        setLastExportSummary(summary);
        void rememberLastExportPath(output);
        void writeExportDefaults({
          quality,
          normalizePeak: exportNormalizePeak,
          writeChapters: exportWriteChapters,
        });
        showBanner(`Export finished. Your video was saved to ${output}`, "success", output);
      }
    } catch (err) {
      showBanner(formatExportError(err), "error");
    } finally {
      await Promise.all([unlistenProgress(), unlistenStarted(), unlistenFinished()]);
      await markExportSessionEnded();
      setExporting(false);
      setExportStatus(null);
    }
  }, [
    duration,
    exportRangeStaleAck,
    exportNormalizePeak,
    exportWriteChapters,
    projectSequence.height,
    projectSequence.fps,
    projectSequence.width,
    quality,
    showBanner,
    state.a1Clips,
    state.clips,
    state.exportRange,
    state.markers,
    state.transitions,
    state.v2Clips,
    state.videoTrackFlags.v2Hidden,
  ]);

  const inspectorAudio = useMemo((): {
    mix: ClipAudioMix;
    canEdit: boolean;
    onChange: (patch: Partial<ClipAudioMix>) => void;
  } | null => {
    if (!canEditTimelineSelection) return null;
    if (selectedClip) {
      const asset = state.assets.find((a) => a.id === selectedClip.assetId);
      if (!asset?.hasAudio && selectedClip.audioLink === "off") return null;
      return {
        mix: selectedClip,
        canEdit: canEditClip,
        onChange: (patch) => dispatch({ type: "UPDATE_CLIP", id: selectedClip.id, patch }),
      };
    }
    if (selectedA1Clip && selectedA1Clip.linkState !== "linked") {
      return {
        mix: selectedA1Clip,
        canEdit: true,
        onChange: (patch) =>
          dispatch({ type: "UPDATE_A1_CLIP", id: selectedA1Clip.id, patch }),
      };
    }
    if (selectedA1Clip?.linkedVideoClipId) {
      const v = state.clips.find((c) => c.id === selectedA1Clip.linkedVideoClipId);
      if (v && isTimelineClip(v)) {
        return {
          mix: v,
          canEdit: canEditClip,
          onChange: (patch) => dispatch({ type: "UPDATE_CLIP", id: v.id, patch }),
        };
      }
    }
    return null;
  }, [
    canEditClip,
    canEditTimelineSelection,
    dispatch,
    selectedA1Clip,
    selectedClip,
    state.assets,
    state.clips,
  ]);

  const inspectorAudioEffects = useMemo(() => {
    if (!canEditTimelineSelection) return null;
    const onClip = (id: string, fx: A1AudioEffectStub[] | undefined) => {
      const normalized = fx?.length ? normalizeA1AudioEffects(fx) : undefined;
      dispatch({
        type: "UPDATE_CLIP",
        id,
        patch: {
          a1Effects: normalized,
          a1EffectsSchema: normalized?.length ? A1_EFFECTS_SCHEMA_VERSION : undefined,
        },
      });
    };
    const onA1 = (id: string, fx: A1AudioEffectStub[] | undefined) => {
      const normalized = fx?.length ? normalizeA1AudioEffects(fx) : undefined;
      dispatch({
        type: "UPDATE_A1_CLIP",
        id,
        patch: {
          a1Effects: normalized,
          a1EffectsSchema: normalized?.length ? A1_EFFECTS_SCHEMA_VERSION : undefined,
        },
      });
    };
    if (selectedClip) {
      const asset = state.assets.find((a) => a.id === selectedClip.assetId);
      if (!asset?.hasAudio && selectedClip.audioLink === "off") return null;
      if (selectedClip.audioLink === "detached") return null;
      return {
        label: selectedClip.label,
        effects: selectedClip.a1Effects,
        canEdit: canEditClip,
        onChange: (fx: A1AudioEffectStub[] | undefined) => onClip(selectedClip.id, fx),
      };
    }
    if (selectedA1Clip && selectedA1Clip.linkState !== "linked") {
      return {
        label: selectedA1Clip.label,
        effects: selectedA1Clip.a1Effects,
        canEdit: canEditA1Clip,
        onChange: (fx: A1AudioEffectStub[] | undefined) => onA1(selectedA1Clip.id, fx),
      };
    }
    if (selectedA1Clip?.linkedVideoClipId) {
      const v = state.clips.find((c) => c.id === selectedA1Clip.linkedVideoClipId);
      if (v && isTimelineClip(v)) {
        return {
          label: v.label,
          effects: v.a1Effects,
          canEdit: canEditClip,
          onChange: (fx: A1AudioEffectStub[] | undefined) => onClip(v.id, fx),
        };
      }
    }
    return null;
  }, [
    canEditA1Clip,
    canEditClip,
    canEditTimelineSelection,
    dispatch,
    selectedA1Clip,
    selectedClip,
    state.assets,
    state.clips,
  ]);

  const applyLoadedProject = useCallback(
    (loaded: LoadedProject, opts?: { markDirty?: boolean }) => {
      projectHydratingRef.current = true;
      dispatch({
        type: "REPLACE_PROJECT",
        assets: loaded.assets,
        clips: loaded.clips,
        v2Clips: loaded.v2Clips,
        videoTrackFlags: loaded.videoTrackFlags,
        a1Clips: loaded.a1Clips,
        a1Solo: loaded.a1Solo,
        transitions: loaded.transitions,
        markers: loaded.markers,
        exportRange: loaded.exportRange,
        sequenceFps: loaded.sequence.fps,
      });
      setProjectTitle(loaded.title);
      setProjectSequence(loaded.sequence);
      setProjectPath(loaded.projectPath);
      setProjectDirty(opts?.markDirty === true);
      setAppPhase("editor");
      if (loaded.projectPath) {
        void recordRecentProject(loaded.projectPath, loaded.title);
      }
      void refreshRecentProjects();
      if (loaded.missingAssets.length > 0) {
        setRelinkMissing(loaded.missingAssets);
        setRelinkDialogOpen(true);
      } else {
        setRelinkMissing([]);
        setRelinkDialogOpen(false);
      }
    },
    [dispatch, refreshRecentProjects],
  );

  const handleProjectTitleChange = useCallback((title: string) => {
    setProjectTitle(title);
    setProjectDirty(true);
  }, []);

  const relinkMissingAsset = useCallback(
    async (assetId: string) => {
      const asset = relinkMissing.find((a) => a.id === assetId);
      if (!asset) return;
      setRelinkBusyId(assetId);
      try {
        const path = await pickRelinkMediaFile();
        if (!path) return;
        const updated = await relinkAssetToPath(asset, path);
        dispatch({ type: "UPDATE_ASSET", asset: updated });
        setRelinkMissing((prev) => prev.filter((a) => a.id !== assetId));
        setProjectDirty(true);
        showBanner(`Relinked ${updated.name}`, "success");
      } catch (err) {
        showBanner(err instanceof Error ? err.message : String(err), "error");
      } finally {
        setRelinkBusyId(null);
      }
    },
    [dispatch, relinkMissing, showBanner],
  );

  const relinkBatchComplete = useCallback(
    (result: { updated: MediaAsset[]; remaining: MediaAsset[] }) => {
      for (const asset of result.updated) {
        dispatch({ type: "UPDATE_ASSET", asset });
      }
      setRelinkMissing(result.remaining);
      if (result.updated.length > 0) {
        setProjectDirty(true);
        const n = result.updated.length;
        showBanner(`Relinked ${n} file${n === 1 ? "" : "s"} from folder`, "success");
      } else {
        showBanner("No matching file names in that folder.", "error");
      }
    },
    [dispatch, showBanner],
  );

  const dismissRecovery = useCallback(() => {
    setRecoveryDialogOpen(false);
    setRecoveryOffer(null);
    void clearRecoverySnapshot();
  }, []);

  const restoreRecovery = useCallback(async () => {
    setRecoveryRestoring(true);
    try {
      const loaded = await loadRecoveryProject();
      if (!loaded) {
        showBanner("Recovery snapshot is missing or invalid.", "error");
        dismissRecovery();
        return;
      }
      setRecoveryDialogOpen(false);
      setRecoveryOffer(null);
      applyLoadedProject(loaded, { markDirty: true });
      showBanner("Restored project from recovery snapshot.", "success");
    } catch (err) {
      showBanner(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setRecoveryRestoring(false);
    }
  }, [applyLoadedProject, dismissRecovery, showBanner]);

  const executePendingExit = useCallback(
    async (pending: PendingExit | null) => {
      if (!pending) return;
      switch (pending.kind) {
        case "welcome":
          setAppPhase("welcome");
          await refreshRecentProjects();
          showBanner("Welcome hub — start a new project or open a .prj file.", "info");
          return;
        case "open-project": {
          if (!isTauri()) {
            showBanner("Open project requires the RenderEdit Studio desktop app.", "error");
            return;
          }
          try {
            const loaded = await openProjectFromDialog();
            if (!loaded) return;
            applyLoadedProject(loaded);
            showBanner(`Opened ${loaded.projectPath}`, "success");
          } catch (err) {
            showBanner(err instanceof Error ? err.message : String(err), "error");
          }
          return;
        }
        case "open-recent": {
          if (!isTauri()) return;
          try {
            const loaded = await openRecentProjectFile(pending.path);
            applyLoadedProject(loaded);
            showBanner(`Opened ${loaded.projectPath}`, "success");
          } catch (err) {
            showBanner(err instanceof Error ? err.message : String(err), "error");
          }
          return;
        }
        case "close-app":
          await destroyAppWindow();
          return;
      }
    },
    [applyLoadedProject, refreshRecentProjects, showBanner],
  );

  const guardEditorExit = useCallback(
    (pending: PendingExit) => {
      if (appPhase === "editor" && projectDirty) {
        pendingExitRef.current = pending;
        setUnsavedDialogOpen(true);
        return;
      }
      void executePendingExit(pending);
    },
    [appPhase, executePendingExit, projectDirty],
  );

  const applyEmptyProject = useCallback(() => {
    const snap = defaultProjectSnapshot();
    projectHydratingRef.current = true;
    dispatch({
      type: "REPLACE_PROJECT",
      assets: snap.assets,
      clips: snap.clips,
      v2Clips: snap.v2Clips,
      videoTrackFlags: snap.videoTrackFlags,
      a1Clips: snap.a1Clips,
      transitions: snap.transitions,
      sequenceFps: snap.sequence.fps,
    });
    setProjectTitle(snap.title);
    setProjectSequence(snap.sequence);
    setProjectPath(null);
    setProjectDirty(false);
    setAppPhase("editor");
  }, [dispatch]);

  const startNewProjectFromWelcome = useCallback(() => {
    applyEmptyProject();
  }, [applyEmptyProject]);

  const openProjectFromWelcome = useCallback(async () => {
    if (!isTauri()) {
      showBanner("Open project requires the RenderEdit Studio desktop app.", "error");
      return;
    }
    try {
      const loaded = await openProjectFromDialog();
      if (!loaded) return;
      applyLoadedProject(loaded);
      showBanner(`Opened ${loaded.projectPath}`, "success");
    } catch (err) {
      showBanner(err instanceof Error ? err.message : String(err), "error");
    }
  }, [applyLoadedProject, showBanner]);

  const openRecentProject = useCallback(
    (path: string) => {
      if (!isTauri()) return;
      guardEditorExit({ kind: "open-recent", path });
    },
    [guardEditorExit],
  );

  const openRecentFromWelcome = useCallback(
    async (path: string) => {
      if (!isTauri()) return;
      try {
        const loaded = await openRecentProjectFile(path);
        applyLoadedProject(loaded);
        showBanner(`Opened ${loaded.projectPath}`, "success");
      } catch (err) {
        showBanner(err instanceof Error ? err.message : String(err), "error");
      }
    },
    [applyLoadedProject, showBanner],
  );

  const returnToWelcome = useCallback(() => {
    guardEditorExit({ kind: "welcome" });
  }, [guardEditorExit]);

  const runOpenProject = useCallback(() => {
    if (!isTauri()) {
      showBanner("Open project requires the RenderEdit Studio desktop app.", "error");
      return;
    }
    guardEditorExit({ kind: "open-project" });
  }, [guardEditorExit, showBanner]);

  const runSaveProject = useCallback(async () => {
    try {
      const result = await saveProject(projectIoContext);
      if (!result) return;
      const nextTitle = titleAfterSave(projectTitle, result.path);
      setProjectTitle(nextTitle);
      setProjectPath(result.path);
      setProjectDirty(false);
      await recordRecentProject(result.path, nextTitle);
      await recordProjectDiskSave(result.path);
      await clearRecoverySnapshot();
      await refreshRecentProjects();
      showBanner(`Saved project to ${result.path}`, "success");
    } catch (err) {
      showBanner(err instanceof Error ? err.message : String(err), "error");
    }
  }, [projectIoContext, projectTitle, refreshRecentProjects, showBanner]);

  const runSaveProjectAs = useCallback(async () => {
    try {
      const result = await saveProjectAs(projectIoContext);
      if (!result) return;
      const nextTitle = titleAfterSave(projectTitle, result.path);
      setProjectTitle(nextTitle);
      setProjectPath(result.path);
      setProjectDirty(false);
      await recordRecentProject(result.path, nextTitle);
      await recordProjectDiskSave(result.path);
      await clearRecoverySnapshot();
      await refreshRecentProjects();
      showBanner(`Saved project to ${result.path}`, "success");
    } catch (err) {
      showBanner(err instanceof Error ? err.message : String(err), "error");
    }
  }, [projectIoContext, projectTitle, refreshRecentProjects, showBanner]);

  const confirmUnsavedSave = useCallback(async () => {
    setUnsavedSaving(true);
    try {
      const result = await saveProject(projectIoContext);
      if (!result) return;
      const nextTitle = titleAfterSave(projectTitle, result.path);
      setProjectTitle(nextTitle);
      setProjectPath(result.path);
      setProjectDirty(false);
      await recordRecentProject(result.path, nextTitle);
      await recordProjectDiskSave(result.path);
      await clearRecoverySnapshot();
      await refreshRecentProjects();
      const pending = pendingExitRef.current;
      pendingExitRef.current = null;
      setUnsavedDialogOpen(false);
      await executePendingExit(pending);
    } catch (err) {
      showBanner(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setUnsavedSaving(false);
    }
  }, [
    executePendingExit,
    projectIoContext,
    projectTitle,
    refreshRecentProjects,
    showBanner,
  ]);

  const closeExportDialog = useCallback(() => {
    setExportDialogOpen(false);
    exportRangeOpenSnapshotRef.current = null;
    setExportRangeStaleAck(false);
  }, []);

  const guardOfflineTimelineForExport = useCallback(async (): Promise<boolean> => {
    await refreshOfflineBinAssets();
    const missingPaths = await findOfflinePathsOnTimeline(
      state.clips,
      state.v2Clips,
      state.a1Clips,
    );
    if (missingPaths.length > 0) {
      showBanner(formatOfflineExportBlockMessage(missingPaths), "error");
      return false;
    }
    return true;
  }, [refreshOfflineBinAssets, showBanner, state.a1Clips, state.clips, state.v2Clips]);

  const proceedOpenExportDialog = useCallback(async () => {
    if (!(await guardOfflineTimelineForExport())) return;
    exportRangeOpenSnapshotRef.current = captureExportRangeSnapshot(state.exportRange, duration);
    setExportRangeStaleAck(false);
    setExportDialogOpen(true);
  }, [duration, guardOfflineTimelineForExport, state.exportRange]);

  const continuePendingExport = useCallback(
    (pending: PendingExportAction | null) => {
      if (pending === "open-dialog") void proceedOpenExportDialog();
      else if (pending === "run-export") void runExportCore();
    },
    [proceedOpenExportDialog, runExportCore],
  );

  const requestRunExport = useCallback(() => {
    if (projectDirty) {
      pendingExportRef.current = "run-export";
      setSaveBeforeExportOpen(true);
      return;
    }
    void runExportCore();
  }, [projectDirty, runExportCore]);

  const openExportDialog = useCallback(async () => {
    if (!isTauri()) {
      showBanner("Export requires the RenderEdit Studio desktop app.", "error");
      return;
    }
    if (!canExportTimeline(state.clips, state.a1Clips)) {
      showBanner("Add at least one video or A1 audio clip before exporting.", "error");
      return;
    }
    if (!(await guardOfflineTimelineForExport())) return;
    if (projectDirty) {
      pendingExportRef.current = "open-dialog";
      setSaveBeforeExportOpen(true);
      return;
    }
    await proceedOpenExportDialog();
  }, [
    guardOfflineTimelineForExport,
    proceedOpenExportDialog,
    projectDirty,
    showBanner,
    state.a1Clips,
    state.clips,
  ]);

  const confirmSaveBeforeExport = useCallback(async () => {
    setSaveBeforeExportSaving(true);
    try {
      const result = await saveProject(projectIoContext);
      if (!result) return;
      const nextTitle = titleAfterSave(projectTitle, result.path);
      setProjectTitle(nextTitle);
      setProjectPath(result.path);
      setProjectDirty(false);
      await recordRecentProject(result.path, nextTitle);
      await recordProjectDiskSave(result.path);
      await clearRecoverySnapshot();
      await refreshRecentProjects();
      showBanner(`Saved project to ${result.path}`, "success");
      const pending = pendingExportRef.current;
      pendingExportRef.current = null;
      setSaveBeforeExportOpen(false);
      continuePendingExport(pending);
    } catch (err) {
      showBanner(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setSaveBeforeExportSaving(false);
    }
  }, [
    continuePendingExport,
    projectIoContext,
    projectTitle,
    refreshRecentProjects,
    showBanner,
  ]);

  const exportRangeStaleSinceOpen = useMemo(() => {
    if (!exportDialogOpen) return false;
    return exportRangeSnapshotChanged(
      exportRangeOpenSnapshotRef.current,
      state.exportRange,
      duration,
    );
  }, [duration, exportDialogOpen, state.exportRange]);

  useEffect(() => {
    if (!exportDialogOpen) return;
    setExportRangeStaleAck(false);
  }, [
    exportDialogOpen,
    state.exportRange.exportIn,
    state.exportRange.exportOut,
    duration,
  ]);

  const splitAtPlayhead = useCallback(() => {
    dispatch({ type: "SPLIT_AT_PLAYHEAD" });
  }, [dispatch]);

  const splitAtTime = useCallback(
    (time: number) => {
      dispatch({ type: "SPLIT_AT_TIME", time });
    },
    [dispatch],
  );

  const canSplit =
    canEditClip &&
    !!playheadContext &&
    playheadContext.localTime > 0.05 &&
    playheadContext.localTime < timelineDurationForClip(playheadContext.clip) - 0.05;

  const exportDialogRef = useRef<HTMLDivElement>(null);
  const exportCancelRef = useRef<HTMLButtonElement>(null);
  const exportButtonRef = useRef<HTMLButtonElement>(null);
  const importDialogRef = useRef<HTMLDivElement>(null);
  const importCancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!exportDialogOpen && !importDialogOpen && !shortcutOverlayOpen) return;
    const dialogEl = exportDialogOpen ? exportDialogRef.current : importDialogRef.current;
    const focusEl = exportDialogOpen ? exportCancelRef.current : importCancelRef.current;
    focusEl?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (exportDialogOpen) {
          closeExportDialog();
          requestAnimationFrame(() => exportButtonRef.current?.focus());
        } else if (importDialogOpen) {
          setImportDialogOpen(false);
        } else {
          setShortcutOverlayOpen(false);
        }
        return;
      }
      if (e.key !== "Tab" || !dialogEl) return;
      const nodes = dialogEl.querySelectorAll<HTMLElement>(
        'button, select, [href], input, textarea, [tabindex]:not([tabindex="-1"])',
      );
      const focusable = Array.from(nodes).filter((el) => !el.hasAttribute("disabled"));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeExportDialog, exportDialogOpen, importDialogOpen, shortcutOverlayOpen]);

  const advancePlayhead = useCallback(
    (time: number) => {
      dispatch({ type: "SET_PLAYHEAD", time });
    },
    [dispatch],
  );

  const handleClipTrimEnd = useCallback(() => {
    if (transitionBlend && transitionBlend.progress < 0.95) return;
    if (!playheadContext) return;
    const clipEnd =
      playheadContext.timelineOffset + timelineDurationForClip(playheadContext.clip);
    if (clipEnd >= duration - 1e-4) {
      dispatch({ type: "SET_PLAYHEAD", time: duration });
      setPlaying(false);
      return;
    }
    dispatch({ type: "SET_PLAYHEAD", time: clipEnd + 0.001 });
  }, [dispatch, duration, playheadContext, setPlaying, transitionBlend]);

  const sequenceFps = projectSequence.fps;

  const scrubTo = useCallback(
    (t: number) => {
      setPlaying(false);
      dispatch({ type: "SET_PLAYHEAD", time: t });
    },
    [dispatch, setPlaying],
  );

  const deleteButtonLabel =
    defaultDeleteMode === "lift" ? "Lift delete" : "Ripple delete";

  const deleteSelection = useCallback(
    (mode: DeleteMode) => {
      if (!state.selectedClipId || !canEditTimelineSelection) return;
      dispatch({ type: "DELETE_CLIP", id: state.selectedClipId, mode });
    },
    [canEditTimelineSelection, dispatch, state.selectedClipId],
  );

  const deleteSelectedMarker = useCallback(() => {
    if (!state.selectedMarkerId) return;
    dispatch({ type: "DELETE_MARKER", id: state.selectedMarkerId });
  }, [dispatch, state.selectedMarkerId]);

  const exportSpan = useMemo(
    () => effectiveExportRange(state.exportRange, duration),
    [duration, state.exportRange],
  );

  const closeAllGaps = useCallback(() => {
    dispatch({ type: "CLOSE_ALL_GAPS" });
  }, [dispatch]);

  const shortcutActions = useMemo<EditorShortcutActions>(
    () => ({
      toggleProgramPlay: () => {
        if (duration <= 0) return;
        setPlaying(!state.isPlaying);
      },
      toggleSourcePlay: () => {
        if (!sourceAsset) return;
        setSourcePlaying(!state.sourceIsPlaying);
      },
      shuttleProgram,
      shuttleSource,
      stepProgramFrames: (delta) => stepPlayheadFrames(delta, sequenceFps),
      stepSourceFrames: (delta) => stepSourceFrames(delta, sequenceFps),
      goProgramStart: () => scrubTo(0),
      goProgramEnd: () => scrubTo(duration),
      goSourceStart: () => {
        setSourcePlaying(false);
        dispatch({ type: "SET_SOURCE_PLAYHEAD", time: 0 });
      },
      goSourceEnd: () => {
        setSourcePlaying(false);
        dispatch({ type: "SET_SOURCE_PLAYHEAD", time: sourceDuration });
      },
      splitAtPlayhead,
      canSplit,
      toggleSnap: () => dispatch({ type: "TOGGLE_SNAP" }),
      setTimelineTool: (tool) => dispatch({ type: "SET_TIMELINE_TOOL", tool }),
      extendClipToPlayhead: () => dispatch({ type: "EXTEND_CLIP_TO_PLAYHEAD" }),
      canExtendClip: canEditClip && !!selectedClip,
      undo,
      redo,
      canUndo,
      canRedo,
      deleteSelection,
      canDeleteSelection:
        canEditTimelineSelection && !!state.selectedClipId && !state.selectedMarkerId,
      defaultDeleteMode,
      addSequenceMarker: () => dispatch({ type: "ADD_MARKER" }),
      canAddSequenceMarker: duration > 0,
      goToNextMarker: () => dispatch({ type: "GO_TO_NEXT_MARKER" }),
      goToPrevMarker: () => dispatch({ type: "GO_TO_PREV_MARKER" }),
      hasSequenceMarkers: state.markers.length > 0,
      setSequenceExportIn: () => dispatch({ type: "SET_EXPORT_IN" }),
      setSequenceExportOut: () => dispatch({ type: "SET_EXPORT_OUT" }),
      clearSequenceExportRange: () => dispatch({ type: "CLEAR_EXPORT_RANGE" }),
      canSetSequenceExportRange: duration > 0,
      deleteSelectedMarker,
      canDeleteSelectedMarker: !!state.selectedMarkerId && !state.selectedClipId,
      setSourceMarkIn: () => dispatch({ type: "SET_SOURCE_MARK_IN" }),
      setSourceMarkOut: () => dispatch({ type: "SET_SOURCE_MARK_OUT" }),
      insertSource: () => dispatch({ type: "INSERT_SOURCE_AT_PLAYHEAD" }),
      overwriteSource: () => dispatch({ type: "OVERWRITE_SOURCE_AT_PLAYHEAD" }),
      rippleOverwriteSource: () => dispatch({ type: "RIPPLE_OVERWRITE_SOURCE_AT_PLAYHEAD" }),
      placeSourceOnV2: () => dispatch({ type: "PLACE_SOURCE_ON_V2_AT_PLAYHEAD" }),
      canPlaceSourceOnV2: Boolean(sourceAsset?.hasVideo),
      addTextOnV2: () => dispatch({ type: "ADD_TEXT_ON_V2_AT_PLAYHEAD" }),
      replaceSourceInSelection: () => dispatch({ type: "REPLACE_SOURCE_IN_SELECTED_CLIP" }),
      canReplaceSource: Boolean(sourceAsset?.hasVideo && canEditClip && selectedClip),
      openImportTimeline: () => openImportDialog("timeline"),
      openImportBin: () => openImportDialog("bin"),
      openProject: () => void runOpenProject(),
      saveProject: () => void runSaveProject(),
      saveProjectAs: () => void runSaveProjectAs(),
      toggleShortcutOverlay: () => setShortcutOverlayOpen((open) => !open),
    }),
    [
      canSplit,
      dispatch,
      duration,
      openImportDialog,
      runOpenProject,
      runSaveProject,
      runSaveProjectAs,
      sequenceFps,
      setPlaying,
      setSourcePlaying,
      shuttleProgram,
      shuttleSource,
      sourceAsset,
      sourceDuration,
      splitAtPlayhead,
      state.isPlaying,
      state.sourceIsPlaying,
      stepPlayheadFrames,
      stepSourceFrames,
      scrubTo,
      undo,
      redo,
      canUndo,
      canRedo,
      canEditTimelineSelection,
      defaultDeleteMode,
      deleteSelection,
      deleteSelectedMarker,
      state.selectedClipId,
      state.selectedMarkerId,
      state.markers.length,
      sourceAsset,
      canEditClip,
      selectedClip,
    ],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (shortcutOverlayOpen && e.key === "Escape") {
        e.preventDefault();
        setShortcutOverlayOpen(false);
        return;
      }
      handleEditorShortcutKey(
        e,
        {
          activeMonitor: state.activeMonitor,
          programDuration: duration,
          sourceDuration,
          hasSourceAsset: !!sourceAsset,
          programIsPlaying: state.isPlaying,
          sourceIsPlaying: state.sourceIsPlaying,
          blockForModal:
            exportDialogOpen || importDialogOpen || shortcutOverlayOpen || appPhase === "welcome",
        },
        shortcutActions,
      );
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    duration,
    exportDialogOpen,
    importDialogOpen,
    shortcutActions,
    shortcutOverlayOpen,
    sourceAsset,
    sourceDuration,
    state.activeMonitor,
    state.isPlaying,
    state.sourceIsPlaying,
    appPhase,
  ]);

  const placeBinAssetOnA1 = useCallback(
    (assetId: string, dropTime: number) => {
      scrubTo(dropTime);
      dispatch({ type: "PLACE_ASSET_ON_A1", assetId, mode: "at_playhead" });
    },
    [dispatch, scrubTo],
  );

  const placeBinAssetOnTimeline = useCallback(
    (assetId: string, dropTime: number) => {
      const nearPlayhead = Math.abs(dropTime - state.playhead) <= 1;
      dispatch({
        type: "PLACE_ASSET_ON_TIMELINE",
        assetId,
        mode: nearPlayhead ? "at_playhead" : "append",
      });
    },
    [dispatch, state.playhead],
  );

  const placeBinAssetOnV2 = useCallback(
    (assetId: string, dropTime: number) => {
      scrubTo(dropTime);
      dispatch({ type: "PLACE_ASSET_ON_V2", assetId, mode: "at_playhead" });
    },
    [dispatch, scrubTo],
  );

  const selectedSourceDuration = selectedClip
    ? state.assets.find((a) => a.id === selectedClip.assetId)?.duration
    : undefined;

  if (appPhase === "welcome") {
    return (
      <>
        <WelcomeScreen
          onStartNewProject={startNewProjectFromWelcome}
          onOpenExistingProject={() => void openProjectFromWelcome()}
          recentProjects={recentProjects}
          onOpenRecentProject={(path) => void openRecentFromWelcome(path)}
          desktopOnly={!isTauri()}
        />
        <UnsavedChangesDialog
          open={unsavedDialogOpen}
          saving={unsavedSaving}
          onCancel={() => {
            pendingExitRef.current = null;
            setUnsavedDialogOpen(false);
          }}
          onDiscard={() => {
            const pending = pendingExitRef.current;
            pendingExitRef.current = null;
            setUnsavedDialogOpen(false);
            void executePendingExit(pending);
          }}
          onSave={() => void confirmUnsavedSave()}
        />
        <RecoveryRestoreDialog
          open={recoveryDialogOpen}
          offer={recoveryOffer}
          restoring={recoveryRestoring}
          onRestore={() => void restoreRecovery()}
          onDismiss={dismissRecovery}
        />
      </>
    );
  }

  return (
    <>
    <EditorLayout
      topBar={
        <TopBar
          ref={exportButtonRef}
          projectTitle={displayProjectTitle(projectTitle, projectPath)}
          projectMetaTitle={projectTitle}
          projectVersion=".prj v1"
          projectDirty={projectDirty}
          onProjectTitleChange={handleProjectTitleChange}
          onOpenProject={() => runOpenProject()}
          onSaveProject={() => void runSaveProject()}
          onSaveProjectAs={() => void runSaveProjectAs()}
          recentProjects={recentProjects}
          onOpenRecentProject={openRecentProject}
          onExport={openExportDialog}
          exporting={exporting}
          onSettings={() => setSettingsDialogOpen(true)}
          onHelp={() => {
            void openInSystemBrowser(FAQ_BLOB_URL);
          }}
          onCloseToWelcome={returnToWelcome}
        />
      }
      notices={
        <>
          {banner && (
            <div
              className={`banner banner--${banner.kind}`}
              role={banner.kind === "error" ? "alert" : "status"}
            >
              <span className="banner__message">{banner.message}</span>
              <span className="banner__actions">
                {banner.revealPath && isTauri() ? (
                  <button
                    type="button"
                    className="btn banner__reveal"
                    onClick={() => void revealItemInDir(banner.revealPath!)}
                  >
                    Reveal in folder
                  </button>
                ) : null}
                <button type="button" className="banner-dismiss" onClick={() => setBanner(null)}>
                  ×
                </button>
              </span>
            </div>
          )}
        </>
      }
      mediaBin={
        <MediaBinPanel
          assets={state.assets}
          searchQuery={mediaSearch}
          onSearchChange={setMediaSearch}
          onImport={importClips}
          onImportToBinOnly={importToBinOnly}
          selectedAssetId={state.sourceAssetId}
          onSelectAsset={(id) => dispatch({ type: "LOAD_SOURCE_ASSET", assetId: id })}
          draggableAssetIds={state.assets
            .filter((a) => !offlineAssetIds.has(a.id))
            .map((a) => a.id)}
          offlineAssetIds={offlineAssetIds}
        />
      }
      sourceMonitor={
        <SourceMonitor
          asset={sourceAsset}
          playhead={state.sourcePlayhead}
          duration={sourceDuration}
          isPlaying={state.sourceIsPlaying}
          playbackRate={state.sourcePlaybackRate}
          marks={state.sourceMarks}
          isActive={state.activeMonitor === "source"}
          onActivate={() => dispatch({ type: "SET_ACTIVE_MONITOR", monitor: "source" })}
          onTogglePlay={() => setSourcePlaying(!state.sourceIsPlaying)}
          onScrub={(t) => {
            dispatch({ type: "SET_SOURCE_PLAYING", playing: false });
            dispatch({ type: "SET_SOURCE_PLAYHEAD", time: t });
          }}
          onPlaybackEnd={() => setSourcePlaying(false)}
          onDecodeError={(message) => showBanner(message, "error")}
        />
      }
      programMonitor={
        <ProgramMonitor
          isActive={state.activeMonitor === "program"}
          onActivate={() => dispatch({ type: "SET_ACTIVE_MONITOR", monitor: "program" })}
          context={playheadContext}
          transitionBlend={transitionBlend}
          overlayContext={programOverlayContext}
          isPlaying={state.isPlaying}
          playbackRate={state.programPlaybackRate}
          playhead={state.playhead}
          duration={duration}
          onTogglePlay={() => setPlaying(!state.isPlaying)}
          onScrub={scrubTo}
          onProgramAdvance={advancePlayhead}
          onClipTrimEnd={handleClipTrimEnd}
          onDecodeError={(message) => showBanner(message, "error")}
          a1Solo={state.a1Solo}
          a1Context={
            a1PlayheadContext
              ? {
                  clip: a1PlayheadContext.clip,
                  sourceTime: a1PlayheadContext.sourceTime,
                }
              : null
          }
          transport={{
            onSkipBack: () => scrubTo(0),
            onSkipForward: () => scrubTo(duration),
            onRewind: () => scrubTo(Math.max(0, state.playhead - 5)),
            onFastForward: () => scrubTo(Math.min(duration, state.playhead + 5)),
          }}
          sequenceWidth={projectSequence.width}
          sequenceHeight={projectSequence.height}
          programFit={programFitFromSequence(projectSequence)}
          showSafeMargins={safeMarginsFromSequence(projectSequence)}
        />
      }
      timeline={
        <TimelineChrome
          clips={state.clips}
          v2Clips={state.v2Clips}
          v1Hidden={state.videoTrackFlags.v1Hidden}
          v2Hidden={state.videoTrackFlags.v2Hidden}
          v1Locked={state.videoTrackFlags.v1Locked}
          v2Locked={state.videoTrackFlags.v2Locked}
          onToggleVideoTrackFlag={(track, flag, value) =>
            dispatch({ type: "SET_VIDEO_TRACK_FLAG", track, flag, value })
          }
          transitions={transitions}
          selectedTransitionId={state.selectedTransitionId}
          onSelectTransition={(id) => dispatch({ type: "SELECT_TRANSITION", id })}
          onBeginTransitionResize={() => dispatch({ type: "CAPTURE_UNDO_CHECKPOINT" })}
          onResizeTransition={(id, durationFrames, skipHistory) =>
            dispatch({
              type: "UPDATE_TRANSITION",
              id,
              durationFrames,
              skipHistory,
            })
          }
          a1Clips={state.a1Clips}
          a1Expanded={state.a1TrackExpanded}
          onA1ExpandedChange={(expanded) =>
            dispatch({ type: "SET_A1_TRACK_EXPANDED", expanded })
          }
          a1Solo={state.a1Solo}
          onA1SoloChange={(solo) => dispatch({ type: "SET_A1_SOLO", solo })}
          assets={state.assets}
          selectedId={state.selectedClipId}
          playhead={state.playhead}
          duration={duration}
          sequenceFps={sequenceFps}
          sequence={projectSequence}
          onSequenceChange={(next) => {
            setProjectSequence(next);
            setProjectDirty(true);
          }}
          zoomPercent={state.timelineZoomPercent}
          onZoomChange={(percent) => dispatch({ type: "SET_TIMELINE_ZOOM", percent })}
          snapEnabled={state.snapEnabled}
          onSnapChange={(enabled) => dispatch({ type: "SET_SNAP_ENABLED", enabled })}
          activeTool={state.timelineTool}
          onActiveToolChange={(tool) => dispatch({ type: "SET_TIMELINE_TOOL", tool })}
          canUseCropTool={canUseCropTool}
          onCropTool={openCropForSelectedClip}
          canTrim={canEditClip}
          onSelect={(id) => dispatch({ type: "SELECT_CLIP", id })}
          onScrub={scrubTo}
          onSlice={splitAtPlayhead}
          canSlice={canSplit}
          onSliceAtTime={canEditClip ? splitAtTime : undefined}
          canSliceAtTime={(t) =>
            canEditClip && canSplitAtTime(state.clips, t, state.transitions, sequenceFps)
          }
          onDropBinAsset={placeBinAssetOnTimeline}
          onDropBinAssetOnV2={placeBinAssetOnV2}
          onAddTextAtV2={(t) => dispatch({ type: "ADD_TEXT_ON_V2_AT_TIME", time: t })}
          onDropBinAssetOnA1={placeBinAssetOnA1}
          onBeginTrimGesture={() => dispatch({ type: "CAPTURE_UNDO_CHECKPOINT" })}
          onTrimClip={(id, patch, skipHistory, options) =>
            dispatch({
              type: "UPDATE_CLIP",
              id,
              patch,
              skipHistory,
              rippleTrim: options?.rippleTrim,
            })
          }
          clipThumbnails={clipThumbnails}
          defaultDeleteMode={defaultDeleteMode}
          onDefaultDeleteModeChange={(mode) => {
            setDefaultDeleteMode(mode);
            writeDefaultDeleteMode(mode);
          }}
          canReplaceFromSource={Boolean(sourceAsset?.hasVideo && canEditClip)}
          onReplaceClipFromSource={(clipId) => {
            if (!sourceAsset?.hasVideo) return;
            dispatch({ type: "REPLACE_SOURCE_IN_SELECTED_CLIP", clipId });
          }}
          canRollingEdit={canEditClip}
          onBeginRollingGesture={() => dispatch({ type: "CAPTURE_UNDO_CHECKPOINT" })}
          onRollingEdit={(leftId, rightId, leftTrimOut, rightTrimIn, skipHistory) =>
            dispatch({
              type: "ROLLING_EDIT",
              leftId,
              rightId,
              leftTrimOut,
              rightTrimIn,
              skipHistory,
            })
          }
          canSlipEdit={canEditClip}
          onBeginSlipGesture={() => dispatch({ type: "CAPTURE_UNDO_CHECKPOINT" })}
          onSlipEdit={(clipId, delta, initial, skipHistory) =>
            dispatch({
              type: "SLIP_EDIT",
              clipId,
              delta,
              initialTrimIn: initial.trimIn,
              initialTrimOut: initial.trimOut,
              initialAudioTrimIn: initial.audioTrimIn,
              initialAudioTrimOut: initial.audioTrimOut,
              skipHistory,
            })
          }
          canSlideEdit={canEditClip}
          onBeginSlideGesture={() => dispatch({ type: "CAPTURE_UNDO_CHECKPOINT" })}
          onSlideEdit={(clipId, prevId, nextId, delta, initial, skipHistory) =>
            dispatch({
              type: "SLIDE_EDIT",
              clipId,
              prevId,
              nextId,
              delta,
              initialPrevTrimOut: initial.prevTrimOut,
              initialNextTrimIn: initial.nextTrimIn,
              skipHistory,
            })
          }
          markers={state.markers}
          selectedMarkerId={state.selectedMarkerId}
          exportRange={state.exportRange}
          onSelectMarker={(id) => dispatch({ type: "SELECT_MARKER", id })}
          onGoToMarker={(id) => dispatch({ type: "GO_TO_MARKER", id })}
        />
      }
      inspector={
        <InspectorPanel
          clips={state.clips}
          transitions={transitions}
          selectedTransition={selectedTransition}
          sequenceFps={sequenceFps}
          canEditTransitions={canEditTransitions}
          onAddTransition={(leadingClipId, transitionType) =>
            dispatch({ type: "ADD_TRANSITION", leadingClipId, transitionType })
          }
          onSetTransitionType={(id, transitionType) =>
            dispatch({ type: "SET_TRANSITION_TYPE", id, transitionType })
          }
          onUpdateTransition={(id, durationFrames) =>
            dispatch({ type: "UPDATE_TRANSITION", id, durationFrames })
          }
          onRemoveTransition={(id) => dispatch({ type: "REMOVE_TRANSITION", id })}
          clip={selectedClip}
          textClip={selectedTextClip}
          onTextChange={(patch) => {
            if (selectedTextClip && canEditClip) {
              dispatch({ type: "UPDATE_TEXT_CLIP", id: selectedTextClip.id, patch });
            }
          }}
          selectedGap={selectedGap}
          onCloseAllGaps={closeAllGaps}
          deleteButtonLabel={deleteButtonLabel}
          previewAsset={sourceAsset}
          sourceMarks={state.sourceMarks}
          canEditClip={canEditClip}
          sourceDurationSecs={selectedSourceDuration}
          onChange={(patch) => {
            if (selectedClip && canEditClip) {
              dispatch({ type: "UPDATE_CLIP", id: selectedClip.id, patch });
            }
          }}
          onDelete={() => {
            const id = selectedTextClip?.id ?? selectedClip?.id;
            if (id && canEditClip) {
              dispatch({
                type: "DELETE_CLIP",
                id,
                mode: defaultDeleteMode,
              });
            }
          }}
          onMove={(dir) => {
            if (selectedClip && canEditClip) {
              dispatch({ type: "MOVE_CLIP", id: selectedClip.id, direction: dir });
            }
          }}
          onSplit={splitAtPlayhead}
          canSplit={canSplit}
          canDetachAudio={
            !!(
              canEditClip &&
              selectedClip &&
              state.assets.find((a) => a.id === selectedClip.assetId)?.hasAudio &&
              selectedClip.audioLink !== "detached"
            )
          }
          onDetachAudio={() => {
            if (selectedClip && canEditClip) {
              dispatch({ type: "DETACH_AUDIO", videoClipId: selectedClip.id });
            }
          }}
          audioMix={inspectorAudio?.mix ?? null}
          canEditAudio={inspectorAudio?.canEdit ?? false}
          onAudioChange={inspectorAudio?.onChange}
          hasLinkedAudio={
            !!(
              selectedClip &&
              state.assets.find((a) => a.id === selectedClip.assetId)?.hasAudio &&
              selectedClip.audioLink !== "detached" &&
              selectedClip.audioLink !== "off"
            )
          }
          slipToolActive={state.timelineTool === "slip"}
          sequenceWidth={projectSequence.width}
          sequenceHeight={projectSequence.height}
          clipOnV2Track={selectedClipOnV2}
          a1Clip={selectedA1Clip}
          canEditA1Clip={canEditA1Clip}
          a1SourceDurationSecs={selectedA1SourceDuration}
          onA1Change={(patch) => {
            if (selectedA1Clip && canEditA1Clip) {
              dispatch({ type: "UPDATE_A1_CLIP", id: selectedA1Clip.id, patch });
            }
          }}
          onA1Delete={() => {
            if (selectedA1Clip && canEditA1Clip) {
              dispatch({
                type: "DELETE_CLIP",
                id: selectedA1Clip.id,
                mode: defaultDeleteMode,
              });
            }
          }}
          markers={state.markers}
          selectedMarkerId={state.selectedMarkerId}
          exportRange={state.exportRange}
          sequenceDuration={duration}
          onSelectMarker={(id) => dispatch({ type: "SELECT_MARKER", id })}
          onGoToMarker={(id) => dispatch({ type: "GO_TO_MARKER", id })}
          onUpdateMarker={(id, patch) => dispatch({ type: "UPDATE_MARKER", id, patch })}
          onDeleteMarker={(id) => dispatch({ type: "DELETE_MARKER", id })}
          onAddMarker={() => dispatch({ type: "ADD_MARKER" })}
          onClearExportRange={() => dispatch({ type: "CLEAR_EXPORT_RANGE" })}
          inspectorTab={inspectorTab}
          onInspectorTabChange={setInspectorTab}
          effectsCropFocusToken={effectsCropFocusToken}
          audioEffectsLabel={inspectorAudioEffects?.label ?? null}
          audioEffectsStack={inspectorAudioEffects?.effects}
          canEditAudioEffects={inspectorAudioEffects?.canEdit ?? false}
          onAudioEffectsChange={inspectorAudioEffects?.onChange}
        />
      }
      statusBar={
        <StatusBar
          playhead={state.playhead}
          ffmpegLabel={ffmpegLabel}
          exportStatus={exportStatus ?? lastExportSummary}
          appVersionLabel={APP_VERSION_LABEL}
        />
      }
    />
      {settingsDialogOpen && (
        <SettingsDialog
          defaultDeleteMode={defaultDeleteMode}
          onDefaultDeleteModeChange={(mode) => {
            setDefaultDeleteMode(mode);
            writeDefaultDeleteMode(mode);
          }}
          exportQuality={quality}
          onExportQualityChange={setQuality}
          exportNormalizePeak={exportNormalizePeak}
          onExportNormalizePeakChange={setExportNormalizePeak}
          exportWriteChapters={exportWriteChapters}
          onExportWriteChaptersChange={setExportWriteChapters}
          onAutosaveIntervalChange={setAutosaveIntervalMinutes}
          onOpenAbout={() => setAboutDialogOpen(true)}
          onClose={() => setSettingsDialogOpen(false)}
        />
      )}
      {aboutDialogOpen && (
        <AboutDialog
          ffmpegLabel={ffmpegLabel}
          onClose={() => setAboutDialogOpen(false)}
          onAutosaveIntervalChange={setAutosaveIntervalMinutes}
        />
      )}
      {exportDialogOpen && (
        <div className="modal-backdrop" role="presentation" onClick={closeExportDialog}>
          <div
            ref={exportDialogRef}
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="export-dialog-title"
            aria-describedby="export-dialog-desc"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="export-dialog-title" className="modal-card__title">
              Export video
            </h2>
            <p id="export-dialog-desc" className="muted small">
              Exports an MP4 video file. Use <strong>Save project</strong> in the project menu to keep your timeline
              as a <code>.prj</code> file.
            </p>
            <p className="muted small">
              {timelineClipsOnly(state.clips).length} clip
              {timelineClipsOnly(state.clips).length === 1 ? "" : "s"} ·{" "}
              {exportSpan
                ? `${(exportSpan.end - exportSpan.start).toFixed(1)}s export range (in/out set)`
                : `${duration.toFixed(1)}s full sequence`}
              . Choose quality, then pick a save location.
            </p>
            {exportRangeStaleSinceOpen ? (
              <p className="modal-notice modal-notice--warn" role="status">
                In/out or sequence length changed since you opened this dialog. Review the range
                above, then click{" "}
                {exportRangeStaleAck ? "Choose location…" : "Confirm range…"} again to continue.
              </p>
            ) : null}
            <label className="modal-field">
              <span id="export-quality-label">Quality</span>
              <select
                value={quality}
                onChange={(e) => setQuality(e.target.value as ExportQuality)}
                aria-labelledby="export-quality-label"
                aria-describedby="export-quality-hint"
              >
                <option value="high">High</option>
                <option value="balanced">Balanced</option>
                <option value="compact">Compact (720p)</option>
              </select>
              <span id="export-quality-hint" className="muted small modal-field__hint">
                {EXPORT_QUALITY_HINT[quality]}
              </span>
            </label>
            <label className="modal-field modal-field--checkbox">
              <input
                type="checkbox"
                checked={exportNormalizePeak}
                onChange={(e) => setExportNormalizePeak(e.target.checked)}
              />
              Normalize audio peak to −1 dBTP
            </label>
            <label className="modal-field modal-field--checkbox">
              <input
                type="checkbox"
                checked={exportWriteChapters}
                disabled={state.markers.length === 0}
                onChange={(e) => setExportWriteChapters(e.target.checked)}
              />
              Write YouTube chapters sidecar (.txt) from markers
            </label>
            <div className="modal-card__actions">
              <button
                ref={exportCancelRef}
                type="button"
                className="btn"
                onClick={closeExportDialog}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn--export"
                onClick={() => requestRunExport()}
                aria-label={
                  exportRangeStaleSinceOpen && !exportRangeStaleAck
                    ? "Confirm export range before choosing save location"
                    : "Choose export save location"
                }
              >
                {exportRangeStaleSinceOpen && !exportRangeStaleAck
                  ? "Confirm range…"
                  : "Choose location…"}
              </button>
            </div>
          </div>
        </div>
      )}
      {importDialogOpen && (
        <div className="modal-backdrop" role="presentation" onClick={() => setImportDialogOpen(false)}>
          <div
            ref={importDialogRef}
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-dialog-title"
            aria-describedby="import-dialog-desc"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="import-dialog-title" className="modal-card__title">
              Import media
            </h2>
            <p id="import-dialog-desc" className="muted small">
              {IMPORT_FORMATS_HINT}
            </p>
            <fieldset className="modal-field modal-field--radio">
              <legend className="modal-field__legend">Add imported files to</legend>
              <label className="modal-radio">
                <input
                  type="radio"
                  name="import-destination"
                  checked={importDestination === "timeline"}
                  onChange={() => setImportDestination("timeline")}
                />
                <span>Project media and timeline (append)</span>
              </label>
              <label className="modal-radio">
                <input
                  type="radio"
                  name="import-destination"
                  checked={importDestination === "bin"}
                  onChange={() => setImportDestination("bin")}
                />
                <span>Project media only (bin)</span>
              </label>
            </fieldset>
            <p className="muted small modal-shortcuts-hint">
              Shortcuts: <kbd>Ctrl</kbd>+<kbd>I</kbd> timeline · <kbd>Ctrl</kbd>+<kbd>M</kbd> bin
            </p>
            <div className="modal-card__actions">
              <button
                ref={importCancelRef}
                type="button"
                className="btn"
                onClick={() => setImportDialogOpen(false)}
              >
                Cancel
              </button>
              <button type="button" className="btn btn--export" onClick={confirmImport}>
                Choose files…
              </button>
            </div>
          </div>
        </div>
      )}
      <ShortcutOverlay open={shortcutOverlayOpen} onClose={() => setShortcutOverlayOpen(false)} />
      <UnsavedChangesDialog
        open={unsavedDialogOpen}
        saving={unsavedSaving}
        onCancel={() => {
          pendingExitRef.current = null;
          setUnsavedDialogOpen(false);
        }}
        onDiscard={() => {
          const pending = pendingExitRef.current;
          pendingExitRef.current = null;
          setUnsavedDialogOpen(false);
          void executePendingExit(pending);
        }}
        onSave={() => void confirmUnsavedSave()}
      />
      <SaveBeforeExportDialog
        open={saveBeforeExportOpen}
        saving={saveBeforeExportSaving}
        onCancel={() => {
          pendingExportRef.current = null;
          setSaveBeforeExportOpen(false);
        }}
        onExportAnyway={() => {
          const pending = pendingExportRef.current;
          pendingExportRef.current = null;
          setSaveBeforeExportOpen(false);
          continuePendingExport(pending);
        }}
        onSave={() => void confirmSaveBeforeExport()}
      />
      <RelinkMediaDialog
        open={relinkDialogOpen}
        missingAssets={relinkMissing}
        busyAssetId={relinkBusyId}
        onRelink={(id) => void relinkMissingAsset(id)}
        onSkip={(id) => {
          setRelinkMissing((prev) => prev.filter((a) => a.id !== id));
          void refreshOfflineBinAssets();
        }}
        onBatchRelinkComplete={relinkBatchComplete}
        onBatchRelinkError={(msg) => showBanner(msg, "error")}
        onDone={() => {
          setRelinkDialogOpen(false);
          void refreshOfflineBinAssets();
        }}
      />
    </>
  );
}