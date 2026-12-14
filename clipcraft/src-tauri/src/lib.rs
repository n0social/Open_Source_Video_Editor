mod clip_schema;
mod commands;
mod ffmpeg;

use commands::{
  export_project, ffmpeg_audio_peaks, ffmpeg_clip_thumbnail, ffmpeg_probe, ffmpeg_version_info,
  read_text_file, write_text_file, ExportGuard,
};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_opener::init())
    .plugin(tauri_plugin_dialog::init())
    .manage(ExportGuard(std::sync::Mutex::new(())))
    .invoke_handler(tauri::generate_handler![
      ffmpeg_probe,
      ffmpeg_version_info,
      ffmpeg_clip_thumbnail,
      ffmpeg_audio_peaks,
      export_project,
      read_text_file,
      write_text_file,
    ])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}