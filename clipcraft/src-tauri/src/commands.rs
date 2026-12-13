use crate::ffmpeg::{
  export_timeline, ffmpeg_version, probe_media, ExportClip, ExportProgress, ExportQuality,
  MediaProbe,
};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, State};
use std::sync::Mutex;

pub struct ExportGuard(pub Mutex<()>);

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportRequest {
  pub clips: Vec<ExportClip>,
  pub output_path: String,
  pub quality: ExportQuality,
}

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

  let app_handle = app.clone();
  export_timeline(
    &request.clips,
    &request.output_path,
    request.quality,
    move |progress: ExportProgress| {
      let _ = app_handle.emit("export-progress", &progress);
    },
  )
}