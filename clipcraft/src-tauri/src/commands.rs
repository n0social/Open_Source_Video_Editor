use crate::ffmpeg::{
  export_timeline, ffmpeg_version, probe_media, ExportClip, ExportProgress, ExportQuality,
  MediaProbe,
};
use serde::{Deserialize, Serialize};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, State};

pub struct ExportGuard(pub Mutex<()>);

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportRequest {
  pub clips: Vec<ExportClip>,
  pub output_path: String,
  pub quality: ExportQuality,
}

/// Emitted once when `export_project` begins (optional for FE; `export-progress` remains canonical).
#[derive(Debug, Clone, Serialize)]
pub struct ExportStartedPayload {
  pub output_path: String,
  pub clip_count: u32,
  pub quality: ExportQuality,
}

/// Emitted after a successful export (optional; `export-progress` with `phase: "done"` still fires).
#[derive(Debug, Clone, Serialize)]
pub struct ExportFinishedPayload {
  pub output_path: String,
}

// --- Tauri events (listen from `@tauri-apps/api/event`) ---
// | Event name          | Payload type              | When |
// |---------------------|---------------------------|------|
// | `export-started`    | `ExportStartedPayload`    | Before FFmpeg work |
// | `export-progress`   | `ExportProgress`          | Throughout export (`phase`: starting, segments, concat, done) |
// | `export-finished`   | `ExportFinishedPayload`   | After success |
// Errors are returned from the `export_project` invoke (rejected promise); no `export-error` event yet.
// Full reference: `clipcraft/src-tauri/README.md`

#[tauri::command]
pub fn ffmpeg_probe(path: String) -> Result<MediaProbe, String> {
  probe_media(&path)
}

#[tauri::command]
pub fn ffmpeg_version_info() -> String {
  ffmpeg_version()
}

#[tauri::command]
pub fn export_project(
  app: AppHandle,
  guard: State<'_, ExportGuard>,
  request: ExportRequest,
) -> Result<(), String> {
  let _lock = guard
    .0
    .lock()
    .map_err(|_| "Another export is already running.".to_string())?;

  let clip_count = request.clips.len() as u32;
  let output_path = request.output_path.clone();
  let started = ExportStartedPayload {
    output_path: output_path.clone(),
    clip_count,
    quality: request.quality.clone(),
  };
  let _ = app.emit("export-started", &started);

  let app_handle = app.clone();
  let result = export_timeline(
    &request.clips,
    &request.output_path,
    request.quality,
    move |progress: ExportProgress| {
      let _ = app_handle.emit("export-progress", &progress);
    },
  );

  if result.is_ok() {
    let _ = app.emit(
      "export-finished",
      &ExportFinishedPayload {
        output_path: output_path.clone(),
      },
    );
  }

  result
}