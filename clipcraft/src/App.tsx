import { useCallback, useEffect, useRef, useState } from "react";
import "./App.css";
import { EditorLayout } from "./components/layout/EditorLayout";
import { InspectorPanel } from "./components/layout/InspectorPanel";
import { MediaBinPanel } from "./components/layout/MediaBinPanel";
import { ProgramMonitor } from "./components/layout/ProgramMonitor";
import { StatusBar } from "./components/layout/StatusBar";
import { TimelineChrome } from "./components/layout/TimelineChrome";
import { TopBar } from "./components/layout/TopBar";
import { useEditor } from "./hooks/useEditor";
import { formatExportError } from "./lib/exportError";
import { shouldBlockGlobalShortcuts } from "./lib/keyboard";
import { canSplitAtTime, clipDuration } from "./lib/time";
import {
  exportTimeline,
  getFfmpegVersion,
  isTauri,
  onExportFinished,
  onExportProgress,
  onExportStarted,
  pickExportPath,
  pickMediaFiles,
  probeMedia,
} from "./lib/tauri";
import type { ExportProgress, ExportQuality, MediaAsset, TimelineClip } from "./types";

const HELP_DOCS_URL = "https://clipcraft.dev/docs";

function basename(path: string): string {
  const parts = path.split(/[/\\]/);
  return parts[parts.length - 1] || path;
}

type BannerKind = "info" | "success" | "error";
type BannerState = { message: string; kind: BannerKind };

export default function App() {
  const { state, dispatch, duration, selectedClip, playheadContext, setPlaying } =
    useEditor();
  const [quality, setQuality] = useState<ExportQuality>("balanced");
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [mediaSearch, setMediaSearch] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [ffmpegLabel, setFfmpegLabel] = useState("Checking FFmpeg…");
  const [banner, setBanner] = useState<BannerState | null>(null);

  const showBanner = useCallback((message: string, kind: BannerKind = "info") => {
    setBanner({ message, kind });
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

  const importMedia = useCallback(
    async (appendToTimeline: boolean) => {
      if (!isTauri()) {
        showBanner("Import requires the ClipCraft desktop app.", "error");
        return;
      }
      try {
        const paths = await pickMediaFiles();
        for (const path of paths) {
          const probe = await probeMedia(path);
          const asset: MediaAsset = {
            id: crypto.randomUUID(),
            path,
            name: basename(path),
            duration: probe.duration_secs,
            width: probe.width,
            height: probe.height,
            hasAudio: probe.has_audio,
            hasVideo: probe.has_video,
          };
          dispatch({ type: "ADD_ASSET", asset });
          if (appendToTimeline) {
            const clip: TimelineClip = {
              id: crypto.randomUUID(),
              assetId: asset.id,
              sourcePath: path,
              label: asset.name,
              trimIn: 0,
              trimOut: Math.max(probe.duration_secs, 0.1),
            };
            dispatch({ type: "ADD_CLIP", clip });
          }
        }
      } catch (err) {
        showBanner(err instanceof Error ? err.message : String(err), "error");
      }
    },
    [dispatch, showBanner],
  );

  const importClips = useCallback(() => importMedia(true), [importMedia]);
  const importToBinOnly = useCallback(() => importMedia(false), [importMedia]);

  const runExport = useCallback(async () => {
    if (!isTauri()) {
      showBanner("Export requires the ClipCraft desktop app.", "error");
      return;
    }
    if (state.clips.length === 0) {
      showBanner("Add at least one clip before exporting.", "error");
      return;
    }
    const output = await pickExportPath();
    if (!output) return;

    setExportDialogOpen(false);
    setExporting(true);
    setExportStatus("Starting export…");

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
        setExportStatus("Export complete");
        showBanner(`Saved to ${p.output_path}`, "success");
      }),
    ]);

    try {
      await exportTimeline(state.clips, output, quality);
      if (!sawExportFinished) {
        showBanner(`Saved to ${output}`, "success");
      }
    } catch (err) {
      showBanner(formatExportError(err), "error");
    } finally {
      await Promise.all([unlistenProgress(), unlistenStarted(), unlistenFinished()]);
      setExporting(false);
      setExportStatus(null);
    }
  }, [quality, showBanner, state.clips]);

  const openExportDialog = useCallback(() => {
    if (!isTauri()) {
      showBanner("Export requires the ClipCraft desktop app.", "error");
      return;
    }
    if (state.clips.length === 0) {
      showBanner("Add at least one clip before exporting.", "error");
      return;
    }
    setExportDialogOpen(true);
  }, [state.clips.length]);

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
    !!playheadContext &&
    playheadContext.localTime > 0.05 &&
    playheadContext.localTime < clipDuration(playheadContext.clip) - 0.05;

  const exportDialogRef = useRef<HTMLDivElement>(null);
  const exportCancelRef = useRef<HTMLButtonElement>(null);
  const exportButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!exportDialogOpen) return;
    exportCancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setExportDialogOpen(false);
        requestAnimationFrame(() => exportButtonRef.current?.focus());
        return;
      }
      if (e.key !== "Tab" || !exportDialogRef.current) return;
      const nodes = exportDialogRef.current.querySelectorAll<HTMLElement>(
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
  }, [exportDialogOpen]);

  const advancePlayhead = useCallback(
    (time: number) => {
      dispatch({ type: "SET_PLAYHEAD", time });
    },
    [dispatch],
  );

  const handleClipTrimEnd = useCallback(() => {
    if (!playheadContext) return;
    const clipEnd = playheadContext.timelineOffset + clipDuration(playheadContext.clip);
    if (clipEnd >= duration - 1e-4) {
      dispatch({ type: "SET_PLAYHEAD", time: duration });
      setPlaying(false);
      return;
    }
    dispatch({ type: "SET_PLAYHEAD", time: clipEnd + 0.001 });
  }, [dispatch, duration, playheadContext, setPlaying]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (exportDialogOpen) return;
      if (shouldBlockGlobalShortcuts(e.target)) return;
      if (e.key === "s" || e.key === "S") {
        if (canSplit) {
          e.preventDefault();
          splitAtPlayhead();
        }
      }
      if (e.key === " ") {
        e.preventDefault();
        if (duration > 0) setPlaying(!state.isPlaying);
      }
      if ((e.metaKey || e.ctrlKey) && (e.key === "i" || e.key === "I")) {
        e.preventDefault();
        void importClips();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canSplit, duration, exportDialogOpen, importClips, setPlaying, splitAtPlayhead, state.isPlaying]);

  const scrubTo = (t: number) => {
    dispatch({ type: "SET_PLAYING", playing: false });
    dispatch({ type: "SET_PLAYHEAD", time: t });
  };

  const selectedSourceDuration = selectedClip
    ? state.assets.find((a) => a.id === selectedClip.assetId)?.duration
    : undefined;

  return (
    <>
    <EditorLayout
      topBar={
        <TopBar
          ref={exportButtonRef}
          projectTitle="Summer Promo"
          projectVersion="v2"
          onExport={openExportDialog}
          exporting={exporting}
          onSettings={() =>
            showBanner("Project settings are coming soon.", "info")
          }
          onHelp={() => {
            window.open(HELP_DOCS_URL, "_blank", "noopener,noreferrer");
          }}
        />
      }
      notices={
        <>
          {banner && (
            <div
              className={`banner banner--${banner.kind}`}
              role={banner.kind === "error" ? "alert" : "status"}
            >
              {banner.message}
              <button type="button" className="banner-dismiss" onClick={() => setBanner(null)}>
                ×
              </button>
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
        />
      }
      programMonitor={
        <ProgramMonitor
          context={playheadContext}
          isPlaying={state.isPlaying}
          playhead={state.playhead}
          duration={duration}
          onTogglePlay={() => setPlaying(!state.isPlaying)}
          onScrub={scrubTo}
          onProgramAdvance={advancePlayhead}
          onClipTrimEnd={handleClipTrimEnd}
          onDecodeError={(message) => showBanner(message, "error")}
          transport={{
            onSkipBack: () => scrubTo(0),
            onSkipForward: () => scrubTo(duration),
            onRewind: () => scrubTo(Math.max(0, state.playhead - 5)),
            onFastForward: () => scrubTo(Math.min(duration, state.playhead + 5)),
          }}
        />
      }
      timeline={
        <TimelineChrome
          clips={state.clips}
          selectedId={state.selectedClipId}
          playhead={state.playhead}
          duration={duration}
          onSelect={(id) => dispatch({ type: "SELECT_CLIP", id })}
          onScrub={scrubTo}
          onSlice={splitAtPlayhead}
          canSlice={canSplit}
          onSliceAtTime={splitAtTime}
          canSliceAtTime={(t) => canSplitAtTime(state.clips, t)}
        />
      }
      inspector={
        <InspectorPanel
          clip={selectedClip}
          sourceDurationSecs={selectedSourceDuration}
          onChange={(patch) => {
            if (selectedClip) {
              dispatch({ type: "UPDATE_CLIP", id: selectedClip.id, patch });
            }
          }}
          onDelete={() => {
            if (selectedClip) dispatch({ type: "DELETE_CLIP", id: selectedClip.id });
          }}
          onMove={(dir) => {
            if (selectedClip) dispatch({ type: "MOVE_CLIP", id: selectedClip.id, direction: dir });
          }}
          onSplit={splitAtPlayhead}
          canSplit={canSplit}
        />
      }
      statusBar={
        <StatusBar
          playhead={state.playhead}
          ffmpegLabel={ffmpegLabel}
          exportStatus={exportStatus}
        />
      }
    />
      {exportDialogOpen && (
        <div className="modal-backdrop" role="presentation" onClick={() => setExportDialogOpen(false)}>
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
              Choose quality, then pick a save location.
            </p>
            <label className="modal-field">
              <span id="export-quality-label">Quality</span>
              <select
                value={quality}
                onChange={(e) => setQuality(e.target.value as ExportQuality)}
                aria-labelledby="export-quality-label"
              >
                <option value="high">High</option>
                <option value="balanced">Balanced</option>
                <option value="compact">Compact (720p)</option>
              </select>
            </label>
            <div className="modal-card__actions">
              <button
                ref={exportCancelRef}
                type="button"
                className="btn"
                onClick={() => setExportDialogOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn--export"
                onClick={() => void runExport()}
                aria-label="Choose export save location"
              >
                Choose location…
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}