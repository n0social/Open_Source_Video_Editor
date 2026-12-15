use crate::ffmpeg::{
  ensure_audio_peaks, ensure_clip_thumbnail, export_timeline, ffmpeg_version, probe_media,
  ExportA1MixClip, ExportClip, ExportOverlayClip, ExportProgress, ExportQuality,
  ExportSequenceSettings, ExportTransition, MediaProbe,
};
use serde::{Deserialize, Serialize};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, State};

pub struct ExportGuard(pub Mutex<()>);

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportRequest {
  pub clips: Vec<ExportClip>,
  #[serde(default)]
  pub a1_mix: Vec<ExportA1MixClip>,
  #[serde(default)]
  pub v2_overlays: Vec<ExportOverlayClip>,
  #[serde(default)]
  pub transitions: Vec<ExportTransition>,
  pub output_path: String,
  pub quality: ExportQuality,
  #[serde(default)]
  pub sequence: ExportSequenceSettings,
  #[serde(default)]
  pub normalize_peak: bool,
  #[serde(default)]
  pub range_start_secs: Option<f64>,
  #[serde(default)]
  pub range_end_secs: Option<f64>,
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
pub fn exit_app(app: AppHandle) {
  app.exit(0);
}

#[tauri::command]
pub fn ffmpeg_version_info() -> String {
  ffmpeg_version()
}

#[tauri::command]
pub fn ffmpeg_clip_thumbnail(
  app: AppHandle,
  path: String,
  at_secs: Option<f64>,
) -> Result<String, String> {
  let cache_root = app
    .path()
    .app_cache_dir()
    .map_err(|e| format!("App cache dir: {e}"))?;
  let out = ensure_clip_thumbnail(&path, at_secs.unwrap_or(0.1), &cache_root.join("thumbnails"))?;
  out
    .to_str()
    .map(|s| s.to_string())
    .ok_or_else(|| "Thumbnail path is not UTF-8".to_string())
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
  let range = match (request.range_start_secs, request.range_end_secs) {
    (Some(start), Some(end)) if end > start => Some((start, end)),
    _ => None,
  };
  let result = export_timeline(
    &request.clips,
    &request.a1_mix,
    &request.v2_overlays,
    &request.transitions,
    &request.output_path,
    request.quality,
    request.sequence,
    request.normalize_peak,
    range,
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

#[tauri::command]
pub fn ffmpeg_audio_peaks(app: AppHandle, path: String) -> Result<Vec<f32>, String> {
  let cache_root = app
    .path()
    .app_cache_dir()
    .map_err(|e| format!("App cache dir: {e}"))?;
  ensure_audio_peaks(&path, &cache_root.join("audio_peaks"))
}

#[tauri::command]
pub fn read_text_file(path: String) -> Result<String, String> {
  std::fs::read_to_string(&path).map_err(|e| format!("Read {}: {e}", path))
}

#[tauri::command]
pub fn write_text_file(path: String, contents: String) -> Result<(), String> {
  if let Some(parent) = std::path::Path::new(&path).parent() {
    if !parent.as_os_str().is_empty() {
      std::fs::create_dir_all(parent).map_err(|e| format!("Create parent dir: {e}"))?;
    }
  }
  std::fs::write(&path, contents).map_err(|e| format!("Write {}: {e}", path))
}

fn app_data_file_path(app: &AppHandle, name: &str) -> Result<std::path::PathBuf, String> {
  if name.is_empty()
    || name.contains('/')
    || name.contains('\\')
    || name.contains("..")
  {
    return Err("Invalid app data file name.".to_string());
  }
  let dir = app
    .path()
    .app_data_dir()
    .map_err(|e| format!("App data dir: {e}"))?;
  std::fs::create_dir_all(&dir).map_err(|e| format!("Create app data dir: {e}"))?;
  Ok(dir.join(name))
}

#[tauri::command]
pub fn path_exists(path: String) -> bool {
  std::path::Path::new(&path).is_file()
}

const RELINK_MEDIA_EXTENSIONS: &[&str] = &[
  "mp4", "mov", "mkv", "webm", "avi", "m4v", "mp3", "wav", "aac", "m4a", "flac", "ogg",
];

fn is_relink_media_file(path: &std::path::Path) -> bool {
  if !path.is_file() {
    return false;
  }
  path
    .extension()
    .and_then(|e| e.to_str())
    .map(|e| RELINK_MEDIA_EXTENSIONS.iter().any(|ext| ext.eq_ignore_ascii_case(e)))
    .unwrap_or(false)
}

/// Lists media files in a folder (non-recursive) for batch relink by basename.
#[tauri::command]
pub fn list_media_files_in_folder(folder: String) -> Result<Vec<String>, String> {
  let dir = std::path::Path::new(&folder);
  if !dir.is_dir() {
    return Err(format!("Not a folder: {folder}"));
  }
  let read = std::fs::read_dir(dir).map_err(|e| format!("Read folder {}: {e}", folder))?;
  let mut out = Vec::new();
  for entry in read {
    let entry = entry.map_err(|e| format!("Read folder entry: {e}"))?;
    let path = entry.path();
    if is_relink_media_file(&path) {
      out.push(
        path
          .into_os_string()
          .into_string()
          .map_err(|_| "Media path is not UTF-8".to_string())?,
      );
    }
  }
  out.sort();
  Ok(out)
}

/// File mtime in milliseconds since UNIX epoch, or `None` if missing / unreadable.
#[tauri::command]
pub fn path_modified_time_ms(path: String) -> Option<u64> {
  let meta = std::fs::metadata(path).ok()?;
  let modified = meta.modified().ok()?;
  modified
    .duration_since(std::time::UNIX_EPOCH)
    .ok()
    .map(|d| d.as_millis() as u64)
}

#[tauri::command]
pub fn get_app_data_dir(app: AppHandle) -> Result<String, String> {
  let dir = app
    .path()
    .app_data_dir()
    .map_err(|e| format!("App data dir: {e}"))?;
  std::fs::create_dir_all(&dir).map_err(|e| format!("Create app data dir: {e}"))?;
  dir.into_os_string()
    .into_string()
    .map_err(|_| "App data path is not UTF-8".to_string())
}

#[tauri::command]
pub fn read_app_data_file(app: AppHandle, name: String) -> Result<String, String> {
  let path = app_data_file_path(&app, &name)?;
  if !path.is_file() {
    return Ok(String::new());
  }
  std::fs::read_to_string(&path).map_err(|e| format!("Read {}: {e}", path.display()))
}

#[tauri::command]
pub fn write_app_data_file(app: AppHandle, name: String, contents: String) -> Result<(), String> {
  let path = app_data_file_path(&app, &name)?;
  std::fs::write(&path, contents).map_err(|e| format!("Write {}: {e}", path.display()))
}
