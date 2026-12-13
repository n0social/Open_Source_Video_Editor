use serde::{Deserialize, Serialize};
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MediaProbe {
    pub duration_secs: f64,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub has_audio: bool,
    pub has_video: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportClip {
    pub source_path: String,
    pub trim_in_secs: f64,
    pub trim_out_secs: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ExportQuality {
    High,
    Balanced,
    Compact,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportProgress {
    pub phase: String,
    pub current: u32,
    pub total: u32,
    pub message: String,
}

pub fn resolve_ffmpeg() -> Result<PathBuf, String> {
  which::which("ffmpeg").map_err(|_| {
    "FFmpeg was not found on your PATH. Install FFmpeg and restart ClipCraft. \
     See https://clipcraft.dev (README) for platform install links."
      .to_string()
  })
}

pub fn resolve_ffprobe() -> Result<PathBuf, String> {
  which::which("ffprobe").map_err(|_| {
    "ffprobe was not found on your PATH. It ships with FFmpeg — install FFmpeg and try again."
      .to_string()
  })
}

pub fn probe_media(path: &str) -> Result<MediaProbe, String> {
  let ffprobe = resolve_ffprobe()?;
  let output = Command::new(ffprobe)
    .args([
      "-v",
      "quiet",
      "-print_format",
      "json",
      "-show_format",
      "-show_streams",
      path,
    ])
    .output()
    .map_err(|e| format!("Failed to run ffprobe: {e}"))?;

  if !output.status.success() {
    return Err(format!(
      "ffprobe failed: {}",
      String::from_utf8_lossy(&output.stderr)
    ));
  }

  let json: serde_json::Value = serde_json::from_slice(&output.stdout)
    .map_err(|e| format!("Invalid ffprobe JSON: {e}"))?;

  let duration_secs = json
    .pointer("/format/duration")
    .and_then(|v| v.as_str())
    .and_then(|s| s.parse::<f64>().ok())
    .unwrap_or(0.0);

  let streams = json
    .get("streams")
    .and_then(|s| s.as_array())
    .cloned()
    .unwrap_or_default();

  let mut width = None;
  let mut height = None;
  let mut has_audio = false;
  let mut has_video = false;

  for stream in streams {
    let codec_type = stream
      .get("codec_type")
      .and_then(|v| v.as_str())
      .unwrap_or("");
    match codec_type {
      "video" if !has_video => {
        has_video = true;
        width = stream.get("width").and_then(|v| v.as_u64()).map(|v| v as u32);
        height = stream
          .get("height")
          .and_then(|v| v.as_u64())
          .map(|v| v as u32);
      }
      "audio" => has_audio = true,
      _ => {}
    }
  }

  Ok(MediaProbe {
    duration_secs,
    width,
    height,
    has_audio,
    has_video,
  })
}

fn quality_args(quality: &ExportQuality) -> Vec<String> {
  match quality {
    ExportQuality::High => vec![
      "-crf".into(),
      "18".into(),
      "-preset".into(),
      "medium".into(),
    ],
    ExportQuality::Balanced => vec![
      "-crf".into(),
      "23".into(),
      "-preset".into(),
      "fast".into(),
    ],
    ExportQuality::Compact => vec![
      "-crf".into(),
      "28".into(),
      "-preset".into(),
      "veryfast".into(),
      "-vf".into(),
      "scale='min(1280,iw)':-2".into(),
    ],
  }
}

fn run_ffmpeg(args: &[String]) -> Result<(), String> {
  let ffmpeg = resolve_ffmpeg()?;
  let status = Command::new(ffmpeg).args(args).status().map_err(|e| {
    format!(
      "Failed to run ffmpeg: {e}. Ensure FFmpeg is installed and on your PATH."
    )
  })?;

  if status.success() {
    Ok(())
  } else {
    Err(format!("ffmpeg exited with status {status}"))
  }
}

fn export_segment(
  source: &str,
  trim_in: f64,
  trim_out: f64,
  dest: &Path,
  quality: &ExportQuality,
) -> Result<(), String> {
  let duration = (trim_out - trim_in).max(0.05);
  let mut args = vec![
    "-y".into(),
    "-ss".into(),
    format!("{trim_in:.3}"),
    "-i".into(),
    source.into(),
    "-t".into(),
    format!("{duration:.3}"),
    "-c:v".into(),
    "libx264".into(),
    "-pix_fmt".into(),
    "yuv420p".into(),
  ];
  args.extend(quality_args(quality));
  args.extend([
    "-c:a".into(),
    "aac".into(),
    "-b:a".into(),
    "192k".into(),
    "-movflags".into(),
    "+faststart".into(),
    dest.to_string_lossy().into_owned(),
  ]);
  run_ffmpeg(&args)
}

pub fn export_timeline<F>(
  clips: &[ExportClip],
  output_path: &str,
  quality: ExportQuality,
  mut on_progress: F,
) -> Result<(), String>
where
  F: FnMut(ExportProgress),
{
  if clips.is_empty() {
    return Err("Add at least one clip before exporting.".into());
  }

  for clip in clips {
    if clip.trim_out_secs <= clip.trim_in_secs {
      return Err("Each clip needs trim out later than trim in.".into());
    }
  }

  let temp_dir = tempfile::tempdir().map_err(|e| format!("Temp dir error: {e}"))?;
  let total = clips.len() as u32;
  let mut segment_paths: Vec<PathBuf> = Vec::with_capacity(clips.len());

  for (index, clip) in clips.iter().enumerate() {
    on_progress(ExportProgress {
      phase: "segments".into(),
      current: index as u32 + 1,
      total,
      message: format!("Rendering segment {} of {}", index + 1, total),
    });

    let seg_path = temp_dir.path().join(format!("seg_{index:04}.mp4"));
    export_segment(
      &clip.source_path,
      clip.trim_in_secs,
      clip.trim_out_secs,
      &seg_path,
      &quality,
    )?;
    segment_paths.push(seg_path);
  }

  on_progress(ExportProgress {
    phase: "concat".into(),
    current: 1,
    total: 1,
    message: "Merging clips…".into(),
  });

  let list_path = temp_dir.path().join("concat.txt");
  let list_body = segment_paths
    .iter()
    .map(|p| format!("file '{}'", p.to_string_lossy().replace('\'', "'\\''")))
    .collect::<Vec<_>>()
    .join("\n");
  std::fs::write(&list_path, list_body).map_err(|e| format!("Write concat list: {e}"))?;

  let mut args = vec![
    "-y".into(),
    "-f".into(),
    "concat".into(),
    "-safe".into(),
    "0".into(),
    "-i".into(),
    list_path.to_string_lossy().into_owned(),
    "-c".into(),
    "copy".into(),
    output_path.into(),
  ];

  if matches!(quality, ExportQuality::Compact) {
    // Segments may differ in resolution after compact scaling — re-mux with copy still works
    // if encode params match; if concat fails, user can re-export balanced.
  }

  let ffmpeg = resolve_ffmpeg()?;
  let status = Command::new(&ffmpeg)
    .args(&args)
    .status()
    .map_err(|e| format!("Failed to run ffmpeg: {e}"))?;

  if !status.success() {
  // Fallback: re-encode final merge for compatibility
    args = vec![
      "-y".into(),
      "-f".into(),
      "concat".into(),
      "-safe".into(),
      "0".into(),
      "-i".into(),
      list_path.to_string_lossy().into_owned(),
      "-c:v".into(),
      "libx264".into(),
      "-pix_fmt".into(),
      "yuv420p".into(),
    ];
    args.extend(quality_args(&quality));
    args.extend([
      "-c:a".into(),
      "aac".into(),
      "-b:a".into(),
      "192k".into(),
      "-movflags".into(),
      "+faststart".into(),
      output_path.into(),
    ]);
    run_ffmpeg(&args)?;
  }

  on_progress(ExportProgress {
    phase: "done".into(),
    current: 1,
    total: 1,
    message: "Export complete".into(),
  });

  Ok(())
}

/// Best-effort FFmpeg version string for the about screen.
pub fn ffmpeg_version() -> String {
  let Ok(ffmpeg) = resolve_ffmpeg() else {
    return "Not installed".into();
  };
  let output = Command::new(ffmpeg).arg("-version").output();
  match output {
    Ok(o) if o.status.success() => {
      BufReader::new(o.stdout.as_slice())
        .lines()
        .next()
        .and_then(|l| l.ok())
        .unwrap_or_else(|| "Unknown".into())
    }
    _ => "Unknown".into(),
  }
}
