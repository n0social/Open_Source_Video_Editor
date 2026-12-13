import { useCallback, useEffect, useState } from "react";
import "./App.css";
import { EditorLayout } from "./components/layout/EditorLayout";
import { InspectorPanel } from "./components/layout/InspectorPanel";
import { MediaBinPanel } from "./components/layout/MediaBinPanel";
import { ProgramMonitor } from "./components/layout/ProgramMonitor";
import { StatusBar } from "./components/layout/StatusBar";
import { TimelineChrome } from "./components/layout/TimelineChrome";
import { TopBar } from "./components/layout/TopBar";
import { useEditor } from "./hooks/useEditor";
import { clipDuration } from "./lib/time";
import {
  exportTimeline,
  getFfmpegVersion,
  isTauri,
  onExportProgress,
  pickExportPath,
  pickMediaFiles,
  probeMedia,
} from "./lib/tauri";
import type { ExportProgress, ExportQuality, MediaAsset, TimelineClip } from "./types";

function basename(path: string): string {
  const parts = path.split(/[/\\]/);
  return parts[parts.length - 1] || path;
}

export default function App() {
  const { state, dispatch, duration, selectedClip, playheadContext, setPlaying } =
    useEditor();
  const [quality, setQuality] = useState<ExportQuality>("balanced");
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [mediaSearch, setMediaSearch] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [ffmpegLabel, setFfmpegLabel] = useState("Checking FFmpeg…");
  const [banner, setBanner] = useState<string | null>(null);

  useEffect(() => {
    void getFfmpegVersion().then((v) => setFfmpegLabel(v));
    if (!isTauri()) {
      setBanner(
        "Browser preview only — run the desktop app (npm run tauri dev) for import, export, and offline editing.",
      );
    }
  }, []);

  const importClips = useCallback(async () => {
    if (!isTauri()) {
      setBanner("Import requires the ClipCraft desktop app.");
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
    } catch (err) {
      setBanner(err instanceof Error ? err.message : String(err));
    }
  }, [dispatch]);

  const runExport = useCallback(async () => {
    if (!isTauri()) {
      setBanner("Export requires the ClipCraft desktop app.");
      return;
    }
    if (state.clips.length === 0) {
      setBanner("Add at least one clip before exporting.");
      return;
    }
    const output = await pickExportPath();
    if (!output) return;

    setExportDialogOpen(false);
    setExporting(true);
    setExportStatus("Starting export…");
    const unlisten = await onExportProgress((p: ExportProgress) => {
      setExportStatus(p.message);
    });
    try {
      await exportTimeline(state.clips, output, quality);
      setBanner(`Saved to ${output}`);
    } catch (err) {
      setBanner(err instanceof Error ? err.message : String(err));
    } finally {
      await unlisten();
      setExporting(false);
      setExportStatus(null);
    }
  }, [quality, state.clips]);

  const openExportDialog = useCallback(() => {
    if (!isTauri()) {
      setBanner("Export requires the ClipCraft desktop app.");
      return;
    }
    if (state.clips.length === 0) {
      setBanner("Add at least one clip before exporting.");
      return;
    }
    setExportDialogOpen(true);
  }, [state.clips.length]);

  const splitAtPlayhead = useCallback(() => {
    dispatch({ type: "SPLIT_AT_PLAYHEAD" });
  }, [dispatch]);

  const canSplit =
    !!playheadContext &&
    playheadContext.localTime > 0.05 &&
    playheadContext.localTime < clipDuration(playheadContext.clip) - 0.05;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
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
  }, [canSplit, duration, importClips, setPlaying, splitAtPlayhead, state.isPlaying]);

  const scrubTo = (t: number) => {
    dispatch({ type: "SET_PLAYING", playing: false });
    dispatch({ type: "SET_PLAYHEAD", time: t });
  };

  return (
    <>
    <EditorLayout
      topBar={
        <TopBar
          projectTitle="Summer Promo"
          projectVersion="v2"
          onExport={openExportDialog}
          exporting={exporting}
        />
      }
      notices={
        <>
          {banner && (
            <div className="banner" role="status">
              {banner}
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
        />
      }
      inspector={
        <InspectorPanel
          clip={selectedClip}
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
            className="modal-card"
            role="dialog"
            aria-labelledby="export-dialog-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="export-dialog-title" className="modal-card__title">
              Export video
            </h2>
            <p className="muted small">Choose quality, then pick a save location.</p>
            <label className="modal-field">
              <span>Quality</span>
              <select
                value={quality}
                onChange={(e) => setQuality(e.target.value as ExportQuality)}
              >
                <option value="high">High</option>
                <option value="balanced">Balanced</option>
                <option value="compact">Compact (720p)</option>
              </select>
            </label>
            <div className="modal-card__actions">
              <button type="button" className="btn" onClick={() => setExportDialogOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn--export" onClick={() => void runExport()}>
                Choose location…
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}