mod clip_schema;
mod commands;
mod ffmpeg;

use commands::{
  exit_app, export_project, ffmpeg_audio_peaks, ffmpeg_clip_thumbnail, ffmpeg_probe,
  ffmpeg_version_info, get_app_data_dir, list_media_files_in_folder, path_exists,
  path_modified_time_ms, read_app_data_file, read_text_file, write_app_data_file, write_text_file,
  ExportGuard,
};
use tauri::{Emitter, WindowEvent};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_opener::init())
    .plugin(tauri_plugin_dialog::init())
    .manage(ExportGuard(std::sync::Mutex::new(())))
    .invoke_handler(tauri::generate_handler![
      exit_app,
      ffmpeg_probe,
      ffmpeg_version_info,
      ffmpeg_clip_thumbnail,
      ffmpeg_audio_peaks,
      export_project,
      read_text_file,
      write_text_file,
      path_exists,
      list_media_files_in_folder,
      path_modified_time_ms,
      get_app_data_dir,
      read_app_data_file,
      write_app_data_file,
    ])
    .on_window_event(|window, event| {
      if let WindowEvent::CloseRequested { api, .. } = event {
        api.prevent_close();
        let _ = window.emit("app-close-requested", ());
      }
    })
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}