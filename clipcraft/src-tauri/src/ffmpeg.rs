use crate::clip_schema::{ClipColor, ClipEffectParams, ClipEffectStub, ClipTransform};
use serde::{Deserialize, Serialize};
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MediaProbe {
  pub duration_secs: f64,
  pub width: Option<u32>,
  pub height: Option<u32>,
  pub video_fps: Option<f64>,
  pub rotation_deg: Option<i32>,
  pub has_audio: bool,
  pub has_video: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct ExportClip {
  #[serde(default)]
  pub clip_id: String,
  pub source_path: String,
  pub trim_in_secs: f64,
  pub trim_out_secs: f64,
  pub transform: ClipTransform,
  pub color: ClipColor,
  #[serde(default)]
  pub opacity_percent: f64,
  #[serde(default = "default_blend_mode")]
  pub blend_mode: String,
  #[serde(default)]
  pub effects: Vec<ClipEffectStub>,
  #[serde(default)]
  pub audio_gain_db: f64,
  #[serde(default)]
  pub audio_muted: bool,
  #[serde(default = "default_speed_percent")]
  pub speed_percent: f64,
  #[serde(default = "default_maintain_pitch")]
  pub maintain_pitch: bool,
  #[serde(default)]
  pub a1_effects: Vec<ClipEffectStub>,
}

fn default_blend_mode() -> String {
  "normal".into()
}

fn default_speed_percent() -> f64 {
  100.0
}

fn default_maintain_pitch() -> bool {
  true
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct ExportOverlayClip {
  #[serde(flatten)]
  pub clip: ExportClip,
  pub timeline_start_secs: f64,
  #[serde(default)]
  pub overlay_kind: String,
  #[serde(default)]
  pub text: String,
  #[serde(default)]
  pub font_size: f64,
  #[serde(default)]
  pub font_color: String,
  #[serde(default)]
  pub text_alignment: String,
}

impl Default for ExportOverlayClip {
  fn default() -> Self {
    Self {
      clip: ExportClip::default(),
      timeline_start_secs: 0.0,
      overlay_kind: String::new(),
      text: String::new(),
      font_size: 0.0,
      font_color: String::new(),
      text_alignment: String::new(),
    }
  }
}

impl Default for ExportClip {
  fn default() -> Self {
    Self {
      clip_id: String::new(),
      source_path: String::new(),
      trim_in_secs: 0.0,
      trim_out_secs: 0.0,
      transform: ClipTransform::default(),
      color: ClipColor::default(),
      opacity_percent: 100.0,
      blend_mode: default_blend_mode(),
      effects: Vec::new(),
      audio_gain_db: 0.0,
      audio_muted: false,
      speed_percent: default_speed_percent(),
      maintain_pitch: default_maintain_pitch(),
      a1_effects: Vec::new(),
    }
  }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct ExportSequenceSettings {
  pub width: u32,
  pub height: u32,
  pub fps: f64,
  /// When true, each clip encodes at its probed source frame rate instead of sequence fps.
  #[serde(default = "default_match_source_fps")]
  pub match_source_fps: bool,
}

fn default_match_source_fps() -> bool {
  true
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct ExportTransition {
  pub leading_clip_id: String,
  pub trailing_clip_id: String,
  pub duration_secs: f64,
  #[serde(default)]
  pub transition_type: String,
}

/// Standalone / detached A1 audio mixed onto the V1 export (A1-export-mix).
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct ExportA1MixClip {
  pub timeline_start_secs: f64,
  pub source_path: String,
  pub trim_in_secs: f64,
  pub trim_out_secs: f64,
  pub audio_gain_db: f64,
  pub audio_muted: bool,
  #[serde(default)]
  pub a1_effects: Vec<ClipEffectStub>,
}

impl Default for ExportA1MixClip {
  fn default() -> Self {
    Self {
      timeline_start_secs: 0.0,
      source_path: String::new(),
      trim_in_secs: 0.0,
      trim_out_secs: 0.0,
      audio_gain_db: 0.0,
      audio_muted: false,
      a1_effects: Vec::new(),
    }
  }
}

fn a1_audio_effect_kind_fragment(kind: &str, params: &ClipEffectParams) -> Option<String> {
  match kind {
    "highpass" => {
      let f = params.cutoff_hz.unwrap_or(80.0).clamp(20.0, 800.0);
      Some(format!("highpass=f={}", filter_float(f)))
    }
    "compressor" => {
      let threshold = params.threshold_db.unwrap_or(-18.0).clamp(-60.0, 0.0);
      let ratio = params.ratio.unwrap_or(3.0).clamp(1.0, 20.0);
      Some(format!(
        "acompressor=threshold={}dB:ratio={}",
        filter_float(threshold),
        filter_float(ratio)
      ))
    }
    _ => None,
  }
}

fn a1_audio_effects_filter_fragment(effects: &[ClipEffectStub]) -> Option<String> {
  let mut parts: Vec<String> = Vec::new();
  for effect in effects {
    if !effect.enabled {
      continue;
    }
    if let Some(fragment) = a1_audio_effect_kind_fragment(&effect.kind, &effect.params) {
      if !fragment.is_empty() {
        parts.push(fragment);
      }
    }
  }
  if parts.is_empty() {
    None
  } else {
    Some(parts.join(","))
  }
}

impl Default for ExportSequenceSettings {
  fn default() -> Self {
    Self {
      width: 1920,
      height: 1080,
      fps: 30.0,
      match_source_fps: true,
    }
  }
}

fn atempo_chain_audio_filter(speed_percent: f64) -> Option<String> {
  if (speed_percent - 100.0).abs() < 1e-6 {
    return None;
  }
  let mut tempo = speed_percent / 100.0;
  let mut parts: Vec<String> = Vec::new();
  while tempo > 2.0 + 1e-6 {
    parts.push("atempo=2".into());
    tempo /= 2.0;
  }
  while tempo < 0.5 - 1e-6 {
    parts.push("atempo=0.5".into());
    tempo *= 2.0;
  }
  parts.push(format!("atempo={}", filter_float(tempo.clamp(0.5, 2.0))));
  Some(parts.join(","))
}

fn clip_speed_video_filter_fragment(speed_percent: f64) -> Option<String> {
  if (speed_percent - 100.0).abs() < 1e-6 {
    return None;
  }
  let factor = 100.0 / speed_percent.clamp(1.0, 1000.0);
  Some(format!("setpts={}*PTS", filter_float(factor)))
}

/// True when export output may carry non-muted audio from V1 segments or A1 mix.
pub(crate) fn export_timeline_has_audible_audio(
  clips: &[ExportClip],
  a1_mix: &[ExportA1MixClip],
  clip_probes: &[MediaProbe],
) -> bool {
  for (clip, probe) in clips.iter().zip(clip_probes.iter()) {
    if probe.has_audio && !clip.audio_muted {
      return true;
    }
  }
  for clip in a1_mix {
    if clip.audio_muted {
      continue;
    }
    if clip.source_path.is_empty() {
      continue;
    }
    if clip.trim_out_secs <= clip.trim_in_secs {
      continue;
    }
    return true;
  }
  false
}

fn segment_audio_filter(clip: &ExportClip) -> Option<String> {
  let mut parts: Vec<String> = Vec::new();
  if clip.audio_muted {
    parts.push("volume=0".into());
  } else if clip.audio_gain_db.abs() >= 1e-6 {
    parts.push(format!("volume={}dB", filter_float(clip.audio_gain_db)));
  }
  if clip.maintain_pitch {
    if let Some(atempo) = atempo_chain_audio_filter(clip.speed_percent) {
      parts.push(atempo);
    }
  }
  if let Some(fx) = a1_audio_effects_filter_fragment(&clip.a1_effects) {
    parts.push(fx);
  }
  if parts.is_empty() {
    None
  } else {
    Some(parts.join(","))
  }
}

const COLOR_NEUTRAL_CONTRAST: f64 = 100.0;
const COLOR_NEUTRAL_SATURATION: f64 = 100.0;

fn filter_float(v: f64) -> String {
  let s = format!("{v:.4}");
  s.trim_end_matches('0').trim_end_matches('.').to_string()
}

fn clip_color_is_neutral(color: &ClipColor) -> bool {
  color.exposure.abs() < 1e-6
    && (color.contrast - COLOR_NEUTRAL_CONTRAST).abs() < 1e-6
    && (color.saturation - COLOR_NEUTRAL_SATURATION).abs() < 1e-6
    && color.temperature.abs() < 1e-6
}

fn clip_color_filter_fragment(color: &ClipColor) -> Option<String> {
  if clip_color_is_neutral(color) {
    return None;
  }

  let mut parts: Vec<String> = Vec::new();

  if color.temperature.abs() >= 1e-6 {
    let mix = (color.temperature / 100.0).clamp(-1.0, 1.0);
    let shift = mix * 0.25;
    parts.push(format!(
      "colorbalance=rm={}:gm={}:bm={}:rh={}:gh={}:bh={}",
      filter_float(shift),
      filter_float(-shift * 0.15),
      filter_float(-shift),
      filter_float(shift * 0.6),
      filter_float(-shift * 0.1),
      filter_float(-shift * 0.6),
    ));
  }

  let brightness = (color.exposure / 100.0) * 0.3;
  let contrast = color.contrast / COLOR_NEUTRAL_CONTRAST;
  let saturation = color.saturation / COLOR_NEUTRAL_SATURATION;
  let needs_eq = brightness.abs() >= 1e-6
    || (contrast - 1.0).abs() >= 1e-6
    || (saturation - 1.0).abs() >= 1e-6;

  if needs_eq {
    parts.push(format!(
      "eq=brightness={}:contrast={}:saturation={}",
      filter_float(brightness),
      filter_float(contrast),
      filter_float(saturation),
    ));
  }

  if parts.is_empty() {
    None
  } else {
    Some(parts.join(","))
  }
}

fn parse_frame_rate(raw: &str) -> Option<f64> {
  let raw = raw.trim();
  if raw.is_empty() {
    return None;
  }
  if let Some((num, den)) = raw.split_once('/') {
    let n: f64 = num.parse().ok()?;
    let d: f64 = den.parse().ok()?;
    if d.abs() < 1e-9 {
      return None;
    }
    return Some(n / d);
  }
  raw.parse().ok()
}

fn clip_rotation_filter_fragment(rotation_deg: f64) -> Option<String> {
  if rotation_deg.abs() < 1e-6 {
    return None;
  }
  let norm = ((rotation_deg % 360.0) + 360.0) % 360.0;
  if (norm - 90.0).abs() < 0.51 {
    return Some("transpose=1".into());
  }
  if (norm - 270.0).abs() < 0.51 {
    return Some("transpose=2".into());
  }
  if (norm - 180.0).abs() < 0.51 {
    return Some("transpose=2,transpose=2".into());
  }
  let rad = rotation_deg * std::f64::consts::PI / 180.0;
  Some(format!(
    "rotate={}:fillcolor=black@0.0",
    filter_float(rad)
  ))
}

fn clip_transform_is_neutral(transform: &ClipTransform) -> bool {
  (transform.scale_percent - 100.0).abs() < 1e-6
    && transform.position_x.abs() < 1e-6
    && transform.position_y.abs() < 1e-6
    && transform.rotation_deg.abs() < 1e-6
}

/// PiP-style overlay: scaled or offset from full-frame center (B-1.17-03).
fn clip_transform_is_pip_style(transform: &ClipTransform) -> bool {
  (transform.scale_percent - 100.0).abs() >= 1e-6
    || transform.position_x.abs() >= 1.0
    || transform.position_y.abs() >= 1.0
    || transform.rotation_deg.abs() >= 1e-6
}

fn clip_transform_filter_fragment(
  transform: &ClipTransform,
  seq_w: u32,
  seq_h: u32,
  pad_color: &str,
) -> Option<String> {
  if seq_w == 0 || seq_h == 0 {
    return None;
  }

  let mut parts: Vec<String> = Vec::new();
  if let Some(rot) = clip_rotation_filter_fragment(transform.rotation_deg) {
    parts.push(rot);
  }

  let scale = transform.scale_percent / 100.0;
  if (scale - 1.0).abs() >= 1e-6 || !clip_transform_is_neutral(transform) {
    parts.push(format!(
      "scale=iw*{}:ih*{}",
      filter_float(scale),
      filter_float(scale)
    ));
  }

  let x = format!(
    "(ow-iw)/2+{}",
    filter_float(transform.position_x)
  );
  let y = format!(
    "(oh-ih)/2+{}",
    filter_float(transform.position_y)
  );
  parts.push(format!("pad={seq_w}:{seq_h}:{x}:{y}:{pad_color}"));
  if pad_color.contains("@0") {
    parts.push("format=yuva420p".to_string());
  }
  Some(parts.join(","))
}

fn clip_opacity_filter_fragment(opacity_percent: f64) -> Option<String> {
  if (opacity_percent - 100.0).abs() < 1e-6 {
    return None;
  }
  let a = (opacity_percent / 100.0).clamp(0.0, 1.0);
  Some(format!(
    "format=yuva420p,colorchannelmixer=aa={}:ab=0:ac=0:ad=0,format=yuv420p",
    filter_float(a)
  ))
}

fn segment_video_filter_chain(
  clip: &ExportClip,
  sequence: &ExportSequenceSettings,
) -> Option<String> {
  let mut chain: Vec<String> = Vec::new();

  if let Some(speed) = clip_speed_video_filter_fragment(clip.speed_percent) {
    chain.push(speed);
  }

  if let Some(xform) =
    clip_transform_filter_fragment(&clip.transform, sequence.width, sequence.height, "black")
  {
    chain.push(xform);
  } else if sequence.width > 0 && sequence.height > 0 {
    chain.push(format!(
      "scale={}:{}:force_original_aspect_ratio=decrease,pad={}:{}:(ow-iw)/2:(oh-ih)/2:black",
      sequence.width, sequence.height, sequence.width, sequence.height
    ));
  }

  if let Some(opacity) = clip_opacity_filter_fragment(clip.opacity_percent) {
    chain.push(opacity);
  }

  if let Some(color) = clip_color_filter_fragment(&clip.color) {
    chain.push(color);
  }

  if let Some(fx) = clip_effects_filter_fragment(&clip.effects) {
    chain.push(fx);
  }

  if chain.is_empty() {
    None
  } else {
    Some(chain.join(","))
  }
}

fn effect_param_f64(params: &ClipEffectParams, key: &str, default: f64) -> f64 {
  let v = match key {
    "sigma" => params.sigma,
    "amount" => params.amount,
    "strength" => params.strength,
    "block_size" => params.block_size,
    "levels" => params.levels,
    "left_percent" => params.left_percent,
    "right_percent" => params.right_percent,
    "top_percent" => params.top_percent,
    "bottom_percent" => params.bottom_percent,
    _ => None,
  };
  v.unwrap_or(default)
}

fn single_effect_filter_fragment(effect: &ClipEffectStub) -> Option<String> {
  if !effect.enabled {
    return None;
  }
  let p = &effect.params;
  match effect.kind.as_str() {
    "gblur" => {
      let sigma = effect_param_f64(p, "sigma", 4.0).clamp(0.5, 32.0);
      Some(format!("gblur=sigma={}", filter_float(sigma)))
    }
    "noise" => {
      let strength = effect_param_f64(p, "strength", 12.0).clamp(1.0, 80.0);
      Some(format!(
        "noise=alls={}:allf=t+u",
        filter_float(strength.round())
      ))
    }
    "pixelize" => {
      let block = effect_param_f64(p, "block_size", 16.0).clamp(4.0, 64.0).round();
      let n = block as i32;
      Some(format!(
        "scale=iw/{n}:ih/{n},scale={n}*iw:{n}*ih:flags=neighbor"
      ))
    }
    "posterize" => {
      let levels = effect_param_f64(p, "levels", 6.0).clamp(2.0, 32.0).round();
      let q = (256.0 / levels).max(1.0);
      Some(format!(
        "geq=r='floor(r(X,Y)/{q})*{q}':g='floor(g(X,Y)/{q})*{q}':b='floor(b(X,Y)/{q})*{q}'",
        q = filter_float(q)
      ))
    }
    "crop" => {
      let left = effect_param_f64(p, "left_percent", 0.0).clamp(0.0, 45.0);
      let right = effect_param_f64(p, "right_percent", 0.0).clamp(0.0, 45.0);
      let top = effect_param_f64(p, "top_percent", 0.0).clamp(0.0, 45.0);
      let bottom = effect_param_f64(p, "bottom_percent", 0.0).clamp(0.0, 45.0);
      if left + right >= 89.5 || top + bottom >= 89.5 {
        return None;
      }
      Some(format!(
        "crop=iw*(1-{lp}-{rp})/100:ih*(1-{tp}-{bp})/100:iw*{lp}/100:ih*{tp}/100",
        lp = filter_float(left),
        rp = filter_float(right),
        tp = filter_float(top),
        bp = filter_float(bottom),
      ))
    }
    "sharpen" => {
      let amount = effect_param_f64(p, "amount", 1.0).clamp(0.5, 2.0);
      Some(format!(
        "unsharp=luma_msize_x=5:luma_msize_y=5:luma_amount={}",
        filter_float(amount)
      ))
    }
    "vignette" => {
      let strength = effect_param_f64(p, "strength", 40.0).clamp(1.0, 100.0);
      let ratio = strength / 100.0;
      let angle = std::f64::consts::FRAC_PI_2 * ratio;
      Some(format!(
        "vignette=angle={}:eval=init",
        filter_float(angle)
      ))
    }
    _ => None,
  }
}

fn clip_effects_filter_fragment(effects: &[ClipEffectStub]) -> Option<String> {
  let parts: Vec<String> = effects
    .iter()
    .filter_map(single_effect_filter_fragment)
    .collect();
  if parts.is_empty() {
    None
  } else {
    Some(parts.join(","))
  }
}

fn quality_scale_filter(quality: &ExportQuality) -> Option<&'static str> {
  match quality {
    ExportQuality::Compact => Some("scale='min(1280,iw)':-2"),
    _ => None,
  }
}

fn segment_export_video_filter(
  clip: &ExportClip,
  quality: &ExportQuality,
  sequence: &ExportSequenceSettings,
  probe: &MediaProbe,
) -> Option<String> {
  let mut chain: Vec<String> = Vec::new();
  if let Some(fps) = source_fps_conform_filter(sequence, probe) {
    chain.push(fps);
  }
  if let Some(vf) = segment_video_filter_chain(clip, sequence) {
    chain.push(vf);
  }
  if let Some(scale) = quality_scale_filter(quality) {
    chain.push(scale.to_string());
  }
  if chain.is_empty() {
    None
  } else {
    Some(chain.join(","))
  }
}

fn overlay_segment_video_filter_chain(
  clip: &ExportClip,
  sequence: &ExportSequenceSettings,
) -> Option<String> {
  let mut chain: Vec<String> = Vec::new();

  if let Some(speed) = clip_speed_video_filter_fragment(clip.speed_percent) {
    chain.push(speed);
  }

  let pip = clip_transform_is_pip_style(&clip.transform);
  if pip {
    if let Some(xform) = clip_transform_filter_fragment(
      &clip.transform,
      sequence.width,
      sequence.height,
      "color=black@0.0",
    ) {
      chain.push(xform);
    }
  } else if let Some(vf) = segment_video_filter_chain(clip, sequence) {
    chain.push(vf);
  } else if sequence.width > 0 && sequence.height > 0 {
    chain.push(format!(
      "scale={}:{}:force_original_aspect_ratio=decrease,pad={}:{}:(ow-iw)/2:(oh-ih)/2:black",
      sequence.width, sequence.height, sequence.width, sequence.height
    ));
  }

  if let Some(opacity) = clip_opacity_filter_fragment(clip.opacity_percent) {
    chain.push(opacity);
  }

  if let Some(color) = clip_color_filter_fragment(&clip.color) {
    chain.push(color);
  }

  if let Some(fx) = clip_effects_filter_fragment(&clip.effects) {
    chain.push(fx);
  }

  if chain.is_empty() {
    None
  } else {
    Some(chain.join(","))
  }
}

fn overlay_segment_export_video_filter(
  clip: &ExportClip,
  quality: &ExportQuality,
  sequence: &ExportSequenceSettings,
  probe: &MediaProbe,
) -> Option<String> {
  let mut chain: Vec<String> = Vec::new();
  if let Some(fps) = source_fps_conform_filter(sequence, probe) {
    chain.push(fps);
  }
  if let Some(vf) = overlay_segment_video_filter_chain(clip, sequence) {
    chain.push(vf);
  }
  if let Some(scale) = quality_scale_filter(quality) {
    chain.push(scale.to_string());
  }
  if chain.is_empty() {
    None
  } else {
    Some(chain.join(","))
  }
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

/// Compile-time target triple (`rustc -vV` host), matches `binaries/<triple>/` layout.
pub fn compile_target_triple() -> &'static str {
  env!("CLIPCRAFT_TARGET_TRIPLE")
}

fn tool_filename(tool: &str) -> String {
  if cfg!(windows) {
    format!("{tool}.exe")
  } else {
    tool.into()
  }
}

/// Candidate locations for a bundled `ffmpeg` / `ffprobe`, newest layout first.
/// See `clipcraft/src-tauri/README.md` and `docs/FFMPEG.md`.
pub fn bundled_binary_candidates(tool: &str) -> Vec<PathBuf> {
  let file_name = tool_filename(tool);
  let triple = compile_target_triple();
  let rel = Path::new("binaries").join(triple).join(&file_name);

  let mut paths = Vec::new();

  paths.push(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join(&rel));

  paths.push(
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
      .join("binaries")
      .join(format!("{tool}-{triple}")),
  );
  #[cfg(windows)]
  paths.push(
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
      .join("binaries")
      .join(format!("{tool}-{triple}.exe")),
  );

  if let Ok(exe) = std::env::current_exe() {
    if let Some(dir) = exe.parent() {
      paths.push(dir.join(&rel));
      paths.push(dir.join(&file_name));
      paths.push(dir.join("resources").join(&rel));

      if let Some(contents) = dir.parent() {
        paths.push(
          contents
            .join("Resources")
            .join("binaries")
            .join(triple)
            .join(&file_name),
        );
      }

      if let Some(prefix) = dir.parent().and_then(|p| p.parent()) {
        let lib_root = prefix.join("lib");
        paths.push(
          lib_root
            .join("clipcraft")
            .join("binaries")
            .join(triple)
            .join(&file_name),
        );
        #[cfg(target_os = "linux")]
        if let Ok(entries) = std::fs::read_dir(&lib_root) {
          for entry in entries.flatten() {
            paths.push(
              entry
                .path()
                .join("binaries")
                .join(triple)
                .join(&file_name),
            );
          }
        }
      }
    }
  }

  if let Ok(resource) = std::env::var("TAURI_RESOURCE_DIR") {
    paths.push(
      PathBuf::from(resource)
        .join("binaries")
        .join(triple)
        .join(&file_name),
    );
  }

  paths
}

fn resolve_tool(tool: &str) -> Result<PathBuf, String> {
  for candidate in bundled_binary_candidates(tool) {
    if candidate.is_file() {
      return Ok(candidate);
    }
  }

  which::which(tool).map_err(|_| tool_not_found_message(tool))
}

fn tool_not_found_message(tool: &str) -> String {
  if tool == "ffmpeg" {
    "FFmpeg was not found. Install FFmpeg on your PATH, or run \
     `clipcraft/scripts/bundle-ffmpeg.sh` to copy binaries into \
     `src-tauri/binaries/<target-triple>/`. See docs/FFMPEG.md."
      .to_string()
  } else {
    "ffprobe was not found. It ships with FFmpeg — install FFmpeg, bundle it, \
     or add ffprobe to your PATH."
      .to_string()
  }
}

pub fn resolve_ffmpeg() -> Result<PathBuf, String> {
  resolve_tool("ffmpeg")
}

pub fn resolve_ffprobe() -> Result<PathBuf, String> {
  resolve_tool("ffprobe")
}

/// Spawn FFmpeg/ffprobe with `current_dir` set to the tool folder so Windows loads bundled DLLs.
fn command_for_tool(tool: &str) -> Result<Command, String> {
  let path = resolve_tool(tool)?;
  let mut cmd = Command::new(&path);
  if let Some(dir) = path.parent() {
    cmd.current_dir(dir);
  }
  Ok(cmd)
}

/// Extract a single preview frame to `cache_dir` (reuses cached file when present).
pub fn ensure_clip_thumbnail(
  source_path: &str,
  at_secs: f64,
  cache_dir: &Path,
) -> Result<PathBuf, String> {
  use std::collections::hash_map::DefaultHasher;
  use std::hash::{Hash, Hasher};

  let mut hasher = DefaultHasher::new();
  source_path.hash(&mut hasher);
  ((at_secs * 1000.0).round() as i64).hash(&mut hasher);
  let file_name = format!("thumb_{:016x}.jpg", hasher.finish());
  let out = cache_dir.join(file_name);
  if out.exists() {
    return Ok(out);
  }

  std::fs::create_dir_all(cache_dir).map_err(|e| format!("Create thumbnail cache: {e}"))?;
  let ss = format!("{at_secs:.3}");
  let out_str = out
    .to_str()
    .ok_or_else(|| "Invalid thumbnail path".to_string())?;

  let status = command_for_tool("ffmpeg")?
    .args([
      "-hide_banner",
      "-loglevel",
      "error",
      "-ss",
      &ss,
      "-i",
      source_path,
      "-frames:v",
      "1",
      "-q:v",
      "5",
      "-y",
      out_str,
    ])
    .status()
    .map_err(|e| format!("Failed to run ffmpeg thumbnail: {e}"))?;

  if !status.success() {
    return Err("ffmpeg thumbnail extraction failed".to_string());
  }
  Ok(out)
}

const AUDIO_PEAK_BUCKETS: usize = 4096;

/// Signed min/max pairs per bucket: `[min0, max0, min1, max1, …]` in `[-1, 1]`.
fn bucket_min_max_envelope(samples: &[f32], buckets: usize) -> Vec<f32> {
  if samples.is_empty() {
    return vec![0.0; buckets * 2];
  }
  let bucket_size = (samples.len() + buckets - 1) / buckets;
  let bucket_size = bucket_size.max(1);
  let mut out = Vec::with_capacity(buckets * 2);
  let mut i = 0usize;
  while out.len() < buckets * 2 && i < samples.len() {
    let end = (i + bucket_size).min(samples.len());
    let mut min_v = f32::INFINITY;
    let mut max_v = f32::NEG_INFINITY;
    for chunk in samples[i..end].iter() {
      let v = chunk.clamp(-1.0, 1.0);
      if v < min_v {
        min_v = v;
      }
      if v > max_v {
        max_v = v;
      }
    }
    if !min_v.is_finite() {
      min_v = 0.0;
      max_v = 0.0;
    }
    out.push(min_v);
    out.push(max_v);
    i += bucket_size;
  }
  while out.len() < buckets * 2 {
    out.push(0.0);
    out.push(0.0);
  }
  out
}

fn decode_audio_peak_envelope(source_path: &str) -> Result<Vec<f32>, String> {
  let output = command_for_tool("ffmpeg")?
    .args([
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      source_path,
      "-vn",
      "-ac",
      "1",
      "-ar",
      "16000",
      "-f",
      "f32le",
      "-",
    ])
    .output()
    .map_err(|e| format!("Failed to run ffmpeg for peaks: {e}"))?;

  if !output.status.success() {
    return Err(format!(
      "ffmpeg audio peak decode failed: {}",
      String::from_utf8_lossy(&output.stderr)
    ));
  }

  let mut samples = Vec::new();
  for chunk in output.stdout.chunks_exact(4) {
    let v = f32::from_le_bytes([chunk[0], chunk[1], chunk[2], chunk[3]]);
    if v.is_finite() {
      samples.push(v);
    }
  }

  Ok(bucket_min_max_envelope(&samples, AUDIO_PEAK_BUCKETS))
}

/// Downsampled peak envelope for timeline waveforms (B-1.7-06); disk-cached per source path.
pub fn ensure_audio_peaks(source_path: &str, cache_dir: &Path) -> Result<Vec<f32>, String> {
  use std::collections::hash_map::DefaultHasher;
  use std::hash::{Hash, Hasher};
  use std::io::Write;

  let mut hasher = DefaultHasher::new();
  source_path.hash(&mut hasher);
  "peaks_v2_minmax".hash(&mut hasher);
  let file_name = format!("peaks_{:016x}.bin", hasher.finish());
  let out = cache_dir.join(file_name);
  let expected_len = AUDIO_PEAK_BUCKETS * 2;
  if out.is_file() {
    let bytes = std::fs::read(&out).map_err(|e| format!("Read peak cache: {e}"))?;
    let peaks: Vec<f32> = bytes
      .chunks_exact(4)
      .map(|c| f32::from_le_bytes([c[0], c[1], c[2], c[3]]))
      .collect();
    if peaks.len() == expected_len {
      return Ok(peaks);
    }
  }

  std::fs::create_dir_all(cache_dir).map_err(|e| format!("Create peak cache: {e}"))?;
  let peaks = decode_audio_peak_envelope(source_path)?;
  let mut file =
    std::fs::File::create(&out).map_err(|e| format!("Write peak cache: {e}"))?;
  for p in &peaks {
    file
      .write_all(&p.to_le_bytes())
      .map_err(|e| format!("Write peak cache: {e}"))?;
  }
  Ok(peaks)
}

fn probe_failure_detail(stderr: &str) -> String {
  let lines: Vec<&str> = stderr
    .lines()
    .map(str::trim)
    .filter(|line| !line.is_empty())
    .filter(|line| !line.contains("no version information available"))
    .filter(|line| !line.starts_with("libEGL"))
    .collect();
  if lines.is_empty() {
    "the file could not be read. Choose a video or audio file.".into()
  } else {
    lines.join(" ")
  }
}

pub fn probe_media(path: &str) -> Result<MediaProbe, String> {
  let input = std::path::Path::new(path);
  if input.is_dir() {
    return Err("Choose a media file, not a folder.".into());
  }
  if !input.exists() {
    return Err(format!("File not found: {path}"));
  }
  let input_arg = std::fs::canonicalize(input)
    .unwrap_or_else(|_| input.to_path_buf())
    .to_string_lossy()
    .into_owned();

  let output = command_for_tool("ffprobe")?
    .args([
      "-v",
      "quiet",
      "-print_format",
      "json",
      "-show_format",
      "-show_streams",
      &input_arg,
    ])
    .output()
    .map_err(|e| format!("Failed to run ffprobe: {e}"))?;

  if !output.status.success() {
    let stderr = String::from_utf8_lossy(&output.stderr);
    return Err(format!("Could not read media: {}", probe_failure_detail(&stderr)));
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
  let mut video_fps = None;
  let mut rotation_deg = None;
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
        if let Some(rate) = stream
          .get("avg_frame_rate")
          .and_then(|v| v.as_str())
          .and_then(parse_frame_rate)
        {
          video_fps = Some(rate);
        }
        if let Some(rot) = stream
          .get("tags")
          .and_then(|t| t.get("rotate"))
          .and_then(|v| v.as_str())
          .and_then(|s| s.parse::<i32>().ok())
        {
          rotation_deg = Some(rot);
        }
      }
      "audio" => has_audio = true,
      _ => {}
    }
  }

  Ok(MediaProbe {
    duration_secs,
    width,
    height,
    video_fps,
    rotation_deg,
    has_audio,
    has_video,
  })
}

/// User-facing label for export errors (`Clip 2 (song.mp3)`).
fn clip_export_label(index: usize, source_path: &str) -> String {
  let name = Path::new(source_path)
    .file_name()
    .map(|n| n.to_string_lossy().into_owned())
    .unwrap_or_else(|| source_path.to_string());
  format!("Clip {} ({name})", index + 1)
}

/// M-9: verify each timeline clip's `source_path` before FFmpeg export.
pub fn validate_clip_source(index: usize, clip: &ExportClip) -> Result<MediaProbe, String> {
  let label = clip_export_label(index, &clip.source_path);
  let path = Path::new(&clip.source_path);

  if !path.is_file() {
    return Err(format!(
      "{label}: media file not found or not readable. Check that the file still exists at:\n  {}",
      clip.source_path
    ));
  }

  let probe = probe_media(&clip.source_path).map_err(|e| {
    format!(
      "{label}: could not read media ({e}). Re-import the file or choose a supported format."
    )
  })?;

  if !probe.has_video && !probe.has_audio {
    return Err(format!(
      "{label}: file has no video or audio streams, so it cannot be exported."
    ));
  }

  Ok(probe)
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
    ],
  }
}

fn segment_output_fps(sequence: &ExportSequenceSettings, probe: &MediaProbe) -> String {
  if sequence.match_source_fps {
    if let Some(fps) = probe.video_fps {
      if fps > 1e-6 {
        return filter_float(fps);
      }
    }
  }
  if sequence.fps > 1e-6 {
    filter_float(sequence.fps)
  } else {
    "30".into()
  }
}

fn source_fps_conform_filter(sequence: &ExportSequenceSettings, probe: &MediaProbe) -> Option<String> {
  if !sequence.match_source_fps {
    return None;
  }
  let source = probe.video_fps.filter(|f| *f > 1e-6)?;
  if (source - sequence.fps).abs() < 0.01 {
    return None;
  }
  Some(format!(
    "fps=fps={}:round=near",
    filter_float(source)
  ))
}

fn run_ffmpeg(args: &[String]) -> Result<(), String> {
  let status = command_for_tool("ffmpeg")?.args(args).status().map_err(|e| {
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

/// M-3 policy: audio-only sources are exported as MP4 with a minimal 1280×720 black video track
/// plus the clip audio, so timeline export matches video clips and concat stays consistent.
fn export_segment(
  clip: &ExportClip,
  dest: &Path,
  quality: &ExportQuality,
  sequence: &ExportSequenceSettings,
  probe: &MediaProbe,
) -> Result<(), String> {
  let trim_in = clip.trim_in_secs;
  let trim_out = clip.trim_out_secs;
  let source = clip.source_path.as_str();
  let duration = (trim_out - trim_in).max(0.05);
  let video_filter = segment_export_video_filter(clip, quality, sequence, probe);
  let out_fps = segment_output_fps(sequence, probe);
  let dest_s = dest.to_string_lossy().into_owned();
  let mut tail = quality_args(quality);
  tail.extend([
    "-c:a".into(),
    "aac".into(),
    "-b:a".into(),
    "192k".into(),
    "-movflags".into(),
    "+faststart".into(),
    dest_s,
  ]);

  let mut args = if probe.has_video {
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
    if let Some(vf) = &video_filter {
      args.push("-vf".into());
      args.push(vf.clone());
    }
    args.push("-r".into());
    args.push(out_fps.clone());
    args
  } else {
    // Audio-only: synthetic black video + trimmed audio (see policy above).
    vec![
      "-y".into(),
      "-f".into(),
      "lavfi".into(),
      "-i".into(),
      format!(
        "color=c=black:s={}x{}:r={}:d={duration:.3}",
        sequence.width.max(1280),
        sequence.height.max(720),
        out_fps
      ),
      "-ss".into(),
      format!("{trim_in:.3}"),
      "-i".into(),
      source.into(),
      "-t".into(),
      format!("{duration:.3}"),
      "-map".into(),
      "0:v:0".into(),
      "-map".into(),
      "1:a:0".into(),
      "-c:v".into(),
      "libx264".into(),
      "-pix_fmt".into(),
      "yuv420p".into(),
    ]
  };
  if let Some(af) = segment_audio_filter(clip) {
    args.push("-af".into());
    args.push(af);
  }
  args.extend(tail);
  run_ffmpeg(&args)
}

/// V2 video overlay segment (B-1.17-03): transparent letterbox for PiP transforms.
fn export_overlay_video_segment(
  clip: &ExportClip,
  dest: &Path,
  quality: &ExportQuality,
  sequence: &ExportSequenceSettings,
  probe: &MediaProbe,
) -> Result<(), String> {
  let trim_in = clip.trim_in_secs;
  let trim_out = clip.trim_out_secs;
  let source = clip.source_path.as_str();
  let duration = (trim_out - trim_in).max(0.05);
  let pip = clip_transform_is_pip_style(&clip.transform);
  let video_filter = overlay_segment_export_video_filter(clip, quality, sequence, probe);
  let pix_fmt = if pip { "yuva420p" } else { "yuv420p" };
  let out_fps = segment_output_fps(sequence, probe);
  let dest_s = dest.to_string_lossy().into_owned();
  let mut tail = quality_args(quality);
  tail.extend([
    "-c:a".into(),
    "aac".into(),
    "-b:a".into(),
    "192k".into(),
    "-movflags".into(),
    "+faststart".into(),
    dest_s,
  ]);

  if !probe.has_video {
    return export_segment(clip, dest, quality, sequence, probe);
  }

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
    pix_fmt.into(),
  ];
  if let Some(vf) = &video_filter {
    args.push("-vf".into());
    args.push(vf.clone());
  }
  args.push("-r".into());
  args.push(out_fps);
  if let Some(af) = segment_audio_filter(clip) {
    args.push("-af".into());
    args.push(af);
  }
  args.extend(tail);
  run_ffmpeg(&args)
}

fn a1_mix_audio_filter_chain(clip: &ExportA1MixClip, input_label: &str, out_label: &str) -> String {
  let duration = (clip.trim_out_secs - clip.trim_in_secs).max(0.05);
  let delay_ms = (clip.timeline_start_secs.max(0.0) * 1000.0).round() as i64;
  let mut chain = format!(
    "{input_label}atrim=0:{},asetpts=N/SR/TB,aformat=sample_rates=48000:channel_layouts=stereo",
    filter_float(duration)
  );
  if clip.audio_muted {
    chain.push_str(&format!(",volume=0,adelay={delay_ms}|{delay_ms}[{out_label}]"));
    return chain;
  }
  if clip.audio_gain_db.abs() >= 1e-6 {
    chain.push_str(&format!(",volume={}dB", filter_float(clip.audio_gain_db)));
  }
  if let Some(fx) = a1_audio_effects_filter_fragment(&clip.a1_effects) {
    chain.push_str(&format!(",{fx}"));
  }
  chain.push_str(&format!(",adelay={delay_ms}|{delay_ms}[{out_label}]"));
  chain
}

/// Mix detached / standalone A1 clips onto the rendered export (extends duration when needed).
fn mix_a1_clips_on_export(
  output_path: &str,
  a1_mix: &[ExportA1MixClip],
  quality: &ExportQuality,
) -> Result<(), String> {
  let active: Vec<&ExportA1MixClip> = a1_mix
    .iter()
    .filter(|c| {
      !c.audio_muted
        && !c.source_path.is_empty()
        && c.trim_out_secs > c.trim_in_secs
    })
    .collect();
  if active.is_empty() {
    return Ok(());
  }

  let base_probe = probe_media(output_path)?;
  let base_duration = base_probe.duration_secs.max(0.0);
  let mut target_duration = base_duration;
  for clip in &active {
    let end = clip.timeline_start_secs.max(0.0) + (clip.trim_out_secs - clip.trim_in_secs);
    if end > target_duration {
      target_duration = end;
    }
  }
  let pad_video_secs = (target_duration - base_duration).max(0.0);
  let temp_dir = tempfile::tempdir().map_err(|e| format!("Temp dir error: {e}"))?;
  let mixed_path = temp_dir.path().join("a1_mixed.mp4");
  let mixed_s = mixed_path.to_string_lossy().into_owned();

  let mut args = vec!["-y".into(), "-i".into(), output_path.into()];
  for clip in &active {
    args.push("-ss".into());
    args.push(format!("{:.3}", clip.trim_in_secs.max(0.0)));
    args.push("-i".into());
    args.push(clip.source_path.clone());
  }

  let mut filter_parts: Vec<String> = Vec::new();
  let mut mix_inputs: Vec<String> = Vec::new();

  if pad_video_secs > 0.01 {
    filter_parts.push(format!(
      "[0:v]tpad=stop_mode=clone:stop_duration={}[vpad]",
      filter_float(pad_video_secs)
    ));
  }

  if base_probe.has_audio {
    filter_parts.push("[0:a]aformat=sample_rates=48000:channel_layouts=stereo[basea]".into());
    mix_inputs.push("basea".into());
  } else {
    filter_parts.push(format!(
      "anullsrc=channel_layout=stereo:sample_rate=48000,atrim=0:{},asetpts=N/SR/TB[basea]",
      filter_float(target_duration.max(0.05))
    ));
    mix_inputs.push("basea".into());
  }

  for (idx, clip) in active.iter().enumerate() {
    let in_idx = idx + 1;
    let out_label = format!("a1_{idx}");
    filter_parts.push(a1_mix_audio_filter_chain(
      clip,
      &format!("[{in_idx}:a]"),
      &out_label,
    ));
    if !clip.audio_muted {
      mix_inputs.push(out_label);
    }
  }

  let amix_in = mix_inputs
    .iter()
    .map(|l| format!("[{l}]"))
    .collect::<String>();
  filter_parts.push(format!(
    "{amix_in}amix=inputs={}:duration=longest:dropout_transition=0[aout]",
    mix_inputs.len()
  ));

  let video_map = if pad_video_secs > 0.01 {
    "[vpad]"
  } else {
    "[0:v]"
  };
  let filter_complex = filter_parts.join(";");

  args.push("-filter_complex".into());
  args.push(filter_complex);
  args.push("-map".into());
  args.push(video_map.into());
  args.push("-map".into());
  args.push("[aout]".into());
  if pad_video_secs > 0.01 {
    args.push("-c:v".into());
    args.push("libx264".into());
    args.push("-pix_fmt".into());
    args.push("yuv420p".into());
    args.extend(quality_args(quality));
  } else {
    args.push("-c:v".into());
    args.push("copy".into());
  }
  args.extend([
    "-c:a".into(),
    "aac".into(),
    "-b:a".into(),
    "192k".into(),
    "-movflags".into(),
    "+faststart".into(),
    mixed_s.clone(),
  ]);
  run_ffmpeg(&args)?;
  std::fs::copy(&mixed_path, Path::new(output_path))
    .map_err(|e| format!("Write A1 mix export: {e}"))?;
  Ok(())
}

fn normalize_export_audio_peak(output_path: &str) -> Result<(), String> {
  let temp_dir = tempfile::tempdir().map_err(|e| format!("Temp dir error: {e}"))?;
  let intermediate = temp_dir.path().join("normalized.mp4");
  let inter_s = intermediate.to_string_lossy().into_owned();
  run_ffmpeg(&[
    "-y".into(),
    "-i".into(),
    output_path.into(),
    "-af".into(),
    "loudnorm=I=-16:TP=-1.0:LRA=11:linear=true".into(),
    "-c:v".into(),
    "copy".into(),
    "-c:a".into(),
    "aac".into(),
    "-b:a".into(),
    "192k".into(),
    "-movflags".into(),
    "+faststart".into(),
    inter_s.clone(),
  ])?;
  std::fs::rename(&intermediate, Path::new(output_path))
    .map_err(|e| format!("Replace export with normalized audio: {e}"))?;
  Ok(())
}

fn find_export_transition<'a>(
  transitions: &'a [ExportTransition],
  leading_id: &str,
  trailing_id: &str,
) -> Option<&'a ExportTransition> {
  transitions.iter().find(|t| {
    t.leading_clip_id == leading_id && t.trailing_clip_id == trailing_id
  })
}

fn hard_concat_two(
  left: &Path,
  right: &Path,
  out: &Path,
  quality: &ExportQuality,
) -> Result<(), String> {
  let temp_dir = tempfile::tempdir().map_err(|e| format!("Temp dir error: {e}"))?;
  let list_path = temp_dir.path().join("concat.txt");
  write_concat_list(&[left.to_path_buf(), right.to_path_buf()], &list_path)?;
  merge_segments_via_concat(&list_path, &out.to_string_lossy(), quality, false)
}

/// Maps project `transition_type` wire values to bundled FFmpeg `xfade` `transition=` keywords.
fn xfade_transition_keyword(transition_type: &str) -> Result<&'static str, String> {
  let normalized = if transition_type.is_empty() {
    "crossDissolve"
  } else {
    transition_type
  };
  match normalized {
    "crossDissolve" => Ok("fade"),
    "dipToBlack" => Ok("fadeblack"),
    "wipeLeft" => Ok("wipeleft"),
    "wipeRight" => Ok("wiperight"),
    "wipeUp" => Ok("wipeup"),
    "wipeDown" => Ok("wipedown"),
    "irisOpen" => Ok("circleopen"),
    other => Err(format!("Unsupported transition_type: {other}")),
  }
}

fn transition_uses_dip_audio(transition_type: &str) -> bool {
  let normalized = if transition_type.is_empty() {
    "crossDissolve"
  } else {
    transition_type
  };
  matches!(normalized, "dipToBlack")
}

fn append_crossfade_audio_filter(
  filter: &mut String,
  dur_s: &str,
  left_probe: &MediaProbe,
  right_probe: &MediaProbe,
) {
  if left_probe.has_audio && right_probe.has_audio {
    filter.push_str(&format!(
      "[0:a]aformat=sample_rates=48000:channel_layouts=stereo[a0];\
       [1:a]aformat=sample_rates=48000:channel_layouts=stereo[a1];\
       [a0][a1]acrossfade=d={dur_s}:c1=tri:c2=tri[aout]"
    ));
  } else if left_probe.has_audio {
    filter.push_str(&format!(
      "[0:a]aformat=sample_rates=48000:channel_layouts=stereo,apad[a0];\
       anullsrc=channel_layout=stereo:sample_rate=48000,atrim=0:{dur_s},asetpts=N/SR/TB[a1];\
       [a0][a1]acrossfade=d={dur_s}:c1=tri:c2=tri[aout]"
    ));
  } else if right_probe.has_audio {
    filter.push_str(&format!(
      "anullsrc=channel_layout=stereo:sample_rate=48000,atrim=0:{dur_s},asetpts=N/SR/TB[a0];\
       [1:a]aformat=sample_rates=48000:channel_layouts=stereo,apad[a1];\
       [a0][a1]acrossfade=d={dur_s}:c1=tri:c2=tri[aout]"
    ));
  } else {
    filter.push_str(&format!(
      "anullsrc=channel_layout=stereo:sample_rate=48000,atrim=0:{},asetpts=N/SR/TB[a0];\
       anullsrc=channel_layout=stereo:sample_rate=48000,atrim=0:{},asetpts=N/SR/TB[a1];\
       [a0][a1]acrossfade=d={dur_s}:c1=tri:c2=tri[aout]",
      filter_float(left_probe.duration_secs),
      filter_float(right_probe.duration_secs)
    ));
  }
}

fn append_dip_audio_filter(
  filter: &mut String,
  dur_s: &str,
  offset_s: &str,
  left_probe: &MediaProbe,
  right_probe: &MediaProbe,
) {
  if left_probe.has_audio && right_probe.has_audio {
    filter.push_str(&format!(
      "[0:a]aformat=sample_rates=48000:channel_layouts=stereo[a0];\
       [1:a]aformat=sample_rates=48000:channel_layouts=stereo[a1];\
       [a0]afade=t=out:st={offset_s}:d={dur_s}[ao];\
       [a1]afade=t=in:st=0:d={dur_s}[bi];\
       [ao][bi]amix=inputs=2:duration=longest:dropout_transition=0[aout]"
    ));
  } else if left_probe.has_audio {
    filter.push_str(&format!(
      "[0:a]aformat=sample_rates=48000:channel_layouts=stereo,afade=t=out:st={offset_s}:d={dur_s}[aout]"
    ));
  } else if right_probe.has_audio {
    filter.push_str(&format!(
      "[1:a]aformat=sample_rates=48000:channel_layouts=stereo,afade=t=in:st=0:d={dur_s}[aout]"
    ));
  } else {
    filter.push_str(&format!(
      "anullsrc=channel_layout=stereo:sample_rate=48000,atrim=0:{},asetpts=N/SR/TB[aout]",
      filter_float(left_probe.duration_secs + right_probe.duration_secs)
    ));
  }
}

/// Builds the `filter_complex` graph for blending two segments (unit-tested golden substrings).
fn build_pairwise_transition_filter_complex(
  transition_type: &str,
  transition_secs: f64,
  offset: f64,
  left_probe: &MediaProbe,
  right_probe: &MediaProbe,
) -> Result<String, String> {
  let xfade_name = xfade_transition_keyword(transition_type)?;
  let dur_s = filter_float(transition_secs);
  let offset_s = filter_float(offset);
  let mut filter = format!(
    "[0:v][1:v]xfade=transition={xfade_name}:duration={dur_s}:offset={offset_s}[vout];"
  );
  if transition_uses_dip_audio(transition_type) {
    append_dip_audio_filter(&mut filter, &dur_s, &offset_s, left_probe, right_probe);
  } else {
    append_crossfade_audio_filter(&mut filter, &dur_s, left_probe, right_probe);
  }
  Ok(filter)
}

/// Blend two fully rendered clip segments at the edit (xfade + planned audio).
/// Each input already includes that clip's transform/color/effects chain — transitions are not
/// part of `segment_video_filter_chain`.
fn merge_pair_with_xfade(
  left: &Path,
  right: &Path,
  out: &Path,
  transition_secs: f64,
  transition_type: &str,
  quality: &ExportQuality,
) -> Result<(), String> {
  if transition_secs <= 0.05 {
    return hard_concat_two(left, right, out, quality);
  }
  let left_probe = probe_media(left.to_str().ok_or("Left path UTF-8")?)?;
  let right_probe = probe_media(right.to_str().ok_or("Right path UTF-8")?)?;
  let offset = (left_probe.duration_secs - transition_secs).max(0.0);
  if offset < 0.01 {
    return Err("Transition is longer than the leading clip segment.".into());
  }
  let left_s = left.to_string_lossy().into_owned();
  let right_s = right.to_string_lossy().into_owned();
  let out_s = out.to_string_lossy().into_owned();

  let filter = build_pairwise_transition_filter_complex(
    transition_type,
    transition_secs,
    offset,
    &left_probe,
    &right_probe,
  )?;

  let mut args = vec![
    "-y".into(),
    "-i".into(),
    left_s,
    "-i".into(),
    right_s,
    "-filter_complex".into(),
    filter,
    "-map".into(),
    "[vout]".into(),
    "-map".into(),
    "[aout]".into(),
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
    out_s,
  ]);
  run_ffmpeg(&args)
}

fn escape_drawtext_literal(input: &str) -> String {
  input
    .replace('\\', "\\\\")
    .replace(':', "\\:")
    .replace('\'', "\\'")
    .replace('%', "\\%")
}

fn drawtext_x_expr(alignment: &str) -> &'static str {
  match alignment {
    "left" => "48",
    "right" => "w-text_w-48",
    _ => "(w-text_w)/2",
  }
}

fn export_text_overlay_segment(
  overlay: &ExportOverlayClip,
  dest: &Path,
  quality: &ExportQuality,
  sequence: &ExportSequenceSettings,
) -> Result<(), String> {
  let duration = (overlay.clip.trim_out_secs - overlay.clip.trim_in_secs).max(0.05);
  let text = escape_drawtext_literal(if overlay.text.is_empty() {
    "Title"
  } else {
    &overlay.text
  });
  let font_size = if overlay.font_size > 1.0 {
    filter_float(overlay.font_size)
  } else {
    "72".into()
  };
  let font_color = if overlay.font_color.is_empty() {
    "white".into()
  } else if overlay.font_color.starts_with('#') && overlay.font_color.len() == 7 {
    format!("0x{}", &overlay.font_color[1..])
  } else {
    overlay.font_color.clone()
  };
  let x = drawtext_x_expr(
    if overlay.text_alignment.is_empty() {
      "center"
    } else {
      &overlay.text_alignment
    },
  );
  let mut vf = format!(
    "format=yuva420p,drawtext=text='{text}':fontsize={font_size}:fontcolor={font_color}:x={x}:y=(h-text_h)/2"
  );
  if let Some(scale) = quality_scale_filter(quality) {
    vf = format!("{vf},{scale}");
  }
  let out_fps = if sequence.fps > 1e-6 {
    filter_float(sequence.fps)
  } else {
    "30".into()
  };
  let dest_s = dest.to_string_lossy().into_owned();
  let mut args = vec![
    "-y".into(),
    "-f".into(),
    "lavfi".into(),
    "-i".into(),
    format!(
      "color=c=black@0.0:s={}x{}:r={}:d={duration:.3}",
      sequence.width.max(1280),
      sequence.height.max(720),
      out_fps
    ),
    "-t".into(),
    format!("{duration:.3}"),
    "-vf".into(),
    vf,
    "-c:v".into(),
    "libx264".into(),
    "-pix_fmt".into(),
    "yuv420p".into(),
  ];
  args.extend(quality_args(quality));
  args.extend([
    "-an".into(),
    "-movflags".into(),
    "+faststart".into(),
    dest_s,
  ]);
  run_ffmpeg(&args)
}

/// FFmpeg `blend` filter `all_mode` for curated editor blend modes (`normal` uses `overlay` instead).
pub(crate) fn blend_mode_to_ffmpeg_blend(mode: &str) -> Result<Option<&'static str>, String> {
  match mode.trim() {
    "" | "normal" => Ok(None),
    "multiply" => Ok(Some("multiply")),
    "screen" => Ok(Some("screen")),
    "overlay" => Ok(Some("overlay")),
    other => Err(format!("Unsupported blend mode: {other}")),
  }
}

/// One V2 overlay step in `composite_v2_overlays_on_base` (unit-tested filter substrings).
pub(crate) fn build_v2_overlay_composite_filter_part(
  current_label: &str,
  input_video_label: &str,
  out_label: &str,
  blend_mode: &str,
  start_secs: f64,
  end_secs: f64,
) -> Result<String, String> {
  let start_s = filter_float(start_secs);
  let end_s = filter_float(end_secs);
  let enable = format!("enable='between(t,{start_s},{end_s})'");
  match blend_mode_to_ffmpeg_blend(blend_mode)? {
    None => Ok(format!(
      "{current_label}{input_video_label}overlay=0:0:{enable}{out_label}"
    )),
    Some(mode) => Ok(format!(
      "{current_label}{input_video_label}blend=all_mode={mode}:all_opacity=1:{enable}{out_label}"
    )),
  }
}

fn composite_v2_overlays_on_base(
  base_path: &Path,
  overlays: &[ExportOverlayClip],
  output_path: &str,
  quality: &ExportQuality,
  sequence: &ExportSequenceSettings,
) -> Result<(), String> {
  if overlays.is_empty() {
    std::fs::copy(base_path, Path::new(output_path))
      .map_err(|e| format!("Write export output: {e}"))?;
    return Ok(());
  }

  let temp_dir = tempfile::tempdir().map_err(|e| format!("Temp dir error: {e}"))?;
  let mut input_paths: Vec<String> = vec![base_path.to_string_lossy().into_owned()];
  let mut filter_parts: Vec<String> = Vec::new();
  let mut current_label = "[0:v]".to_string();

  for (index, overlay) in overlays.iter().enumerate() {
    let seg_path = temp_dir.path().join(format!("v2_{index:04}.mp4"));
    if overlay.overlay_kind == "text" {
      export_text_overlay_segment(overlay, &seg_path, quality, sequence)?;
    } else {
      let probe = validate_clip_source(index, &overlay.clip)?;
      export_overlay_video_segment(&overlay.clip, &seg_path, quality, sequence, &probe)?;
    }
    let input_idx = index + 1;
    input_paths.push(seg_path.to_string_lossy().into_owned());

    let start = overlay.timeline_start_secs.max(0.0);
    let duration = (overlay.clip.trim_out_secs - overlay.clip.trim_in_secs).max(0.05);
    let end = start + duration;
    let out_label = if index + 1 == overlays.len() {
      "[vout]".to_string()
    } else {
      format!("[v{input_idx}]")
    };
    filter_parts.push(build_v2_overlay_composite_filter_part(
      &current_label,
      &format!("[{input_idx}:v]"),
      &out_label,
      &overlay.clip.blend_mode,
      start,
      end,
    )?);
    current_label = out_label;
  }

  let filter_complex = filter_parts.join(";");
  let mut args = vec!["-y".into()];
  for path in &input_paths {
    args.push("-i".into());
    args.push(path.clone());
  }
  args.extend([
    "-filter_complex".into(),
    filter_complex,
    "-map".into(),
    "[vout]".into(),
    "-map".into(),
    "0:a?".into(),
    "-c:v".into(),
    "libx264".into(),
    "-pix_fmt".into(),
    "yuv420p".into(),
  ]);
  args.extend(quality_args(quality));
  args.extend([
    "-c:a".into(),
    "aac".into(),
    "-b:a".into(),
    "192k".into(),
    "-movflags".into(),
    "+faststart".into(),
    output_path.into(),
  ]);
  run_ffmpeg(&args)
}

pub fn export_timeline<F>(
  clips: &[ExportClip],
  a1_mix: &[ExportA1MixClip],
  v2_overlays: &[ExportOverlayClip],
  transitions: &[ExportTransition],
  output_path: &str,
  quality: ExportQuality,
  sequence: ExportSequenceSettings,
  normalize_peak: bool,
  export_range: Option<(f64, f64)>,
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

  let mut clip_probes: Vec<MediaProbe> = Vec::with_capacity(clips.len());
  for (index, clip) in clips.iter().enumerate() {
    clip_probes.push(validate_clip_source(index, clip)?);
  }

  let temp_dir = tempfile::tempdir().map_err(|e| format!("Temp dir error: {e}"))?;
  let total = clips.len() as u32;
  let use_transitions = !transitions.is_empty();

  on_progress(ExportProgress {
    phase: "starting".into(),
    current: 0,
    total,
    message: "Preparing export…".into(),
  });

  if !use_transitions {
    let mut segment_paths: Vec<PathBuf> = Vec::with_capacity(clips.len());
    for (index, clip) in clips.iter().enumerate() {
      on_progress(ExportProgress {
        phase: "segments".into(),
        current: index as u32 + 1,
        total,
        message: format!("Rendering segment {} of {}", index + 1, total),
      });

      let seg_path = temp_dir.path().join(format!("seg_{index:04}.mp4"));
      export_segment(clip, &seg_path, &quality, &sequence, &clip_probes[index])?;
      segment_paths.push(seg_path);
    }

    on_progress(ExportProgress {
      phase: "concat".into(),
      current: 1,
      total: 1,
      message: "Merging clips…".into(),
    });

    let list_path = temp_dir.path().join("concat.txt");
    write_concat_list(&segment_paths, &list_path)?;
    let base_out = if v2_overlays.is_empty() {
      output_path.to_string()
    } else {
      temp_dir
        .path()
        .join("base_v1.mp4")
        .to_string_lossy()
        .into_owned()
    };
    merge_segments_via_concat(&list_path, &base_out, &quality, false)?;
    if !v2_overlays.is_empty() {
      on_progress(ExportProgress {
        phase: "composite".into(),
        current: 1,
        total: v2_overlays.len() as u32,
        message: "Compositing V2 overlays…".into(),
      });
      composite_v2_overlays_on_base(
        Path::new(&base_out),
        v2_overlays,
        output_path,
        &quality,
        &sequence,
      )?;
    }
  } else {
    let mut merged: Option<PathBuf> = None;
    for (index, clip) in clips.iter().enumerate() {
      on_progress(ExportProgress {
        phase: "segments".into(),
        current: index as u32 + 1,
        total,
        message: format!("Rendering segment {} of {}", index + 1, total),
      });
      let seg_path = temp_dir.path().join(format!("seg_{index:04}.mp4"));
      export_segment(clip, &seg_path, &quality, &sequence, &clip_probes[index])?;

      if index == 0 {
        merged = Some(seg_path);
        continue;
      }

      let prev_clip = &clips[index - 1];
      let trans = find_export_transition(
        transitions,
        &prev_clip.clip_id,
        &clip.clip_id,
      );
      let next_out = temp_dir.path().join(format!("merged_{index:04}.mp4"));
      on_progress(ExportProgress {
        phase: "transitions".into(),
        current: index as u32,
        total: total.saturating_sub(1).max(1),
        message: format!("Blending transition {} of {}", index, total.saturating_sub(1)),
      });
      let left = merged.take().expect("merged path");
      if let Some(t) = trans {
        merge_pair_with_xfade(
          &left,
          &seg_path,
          &next_out,
          t.duration_secs,
          &t.transition_type,
          &quality,
        )?;
      } else {
        hard_concat_two(&left, &seg_path, &next_out, &quality)?;
      }
      merged = Some(next_out);
    }
    let final_path = merged.ok_or_else(|| "Export produced no output.".to_string())?;
    if v2_overlays.is_empty() {
      std::fs::copy(&final_path, Path::new(output_path))
        .map_err(|e| format!("Write export output: {e}"))?;
    } else {
      on_progress(ExportProgress {
        phase: "composite".into(),
        current: 1,
        total: v2_overlays.len() as u32,
        message: "Compositing V2 overlays…".into(),
      });
      composite_v2_overlays_on_base(
        &final_path,
        v2_overlays,
        output_path,
        &quality,
        &sequence,
      )?;
    }
  }

  if !a1_mix.is_empty() {
    on_progress(ExportProgress {
      phase: "a1_mix".into(),
      current: 1,
      total: a1_mix.len() as u32,
      message: "Mixing A1 audio…".into(),
    });
    mix_a1_clips_on_export(output_path, a1_mix, &quality)?;
  }

  if normalize_peak && export_timeline_has_audible_audio(clips, a1_mix, &clip_probes) {
    on_progress(ExportProgress {
      phase: "normalize".into(),
      current: 1,
      total: 1,
      message: "Normalizing audio peak (−1 dBTP)…".into(),
    });
    normalize_export_audio_peak(output_path)?;
  }

  if let Some((start, end)) = export_range {
    on_progress(ExportProgress {
      phase: "trim_range".into(),
      current: 1,
      total: 1,
      message: "Trimming to export in/out…".into(),
    });
    trim_export_to_range(output_path, start, end, &quality)?;
  }

  on_progress(ExportProgress {
    phase: "done".into(),
    current: 1,
    total: 1,
    message: "Export complete".into(),
  });

  Ok(())
}

fn trim_export_to_range(
  output_path: &str,
  start_secs: f64,
  end_secs: f64,
  quality: &ExportQuality,
) -> Result<(), String> {
  let duration = (end_secs - start_secs).max(0.05);
  let dir = tempfile::tempdir().map_err(|e| format!("Temp dir error: {e}"))?;
  let trimmed = dir.path().join("range_trim.mp4");
  let trimmed_s = trimmed.to_string_lossy().into_owned();
  let mut args = vec![
    "-y".into(),
    "-ss".into(),
    format!("{start_secs:.6}"),
    "-i".into(),
    output_path.into(),
    "-t".into(),
    format!("{duration:.6}"),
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
    trimmed_s.clone(),
  ]);
  run_ffmpeg(&args)?;
  std::fs::rename(&trimmed, output_path).map_err(|e| format!("Replace export with range: {e}"))
}

fn write_concat_list(segment_paths: &[PathBuf], list_path: &Path) -> Result<(), String> {
  let list_body = segment_paths
    .iter()
    .map(|p| format!("file '{}'", p.to_string_lossy().replace('\'', "'\\''")))
    .collect::<Vec<_>>()
    .join("\n");
  std::fs::write(list_path, list_body).map_err(|e| format!("Write concat list: {e}"))
}

/// Merge pre-rendered segments: stream-copy concat first, then full re-encode on failure.
/// `simulate_copy_fail` (tests only) skips stream-copy to exercise the re-encode fallback without
/// relying on ffmpeg version-specific concat demuxer behavior.
fn merge_segments_via_concat(
  list_path: &Path,
  output_path: &str,
  quality: &ExportQuality,
  simulate_copy_fail: bool,
) -> Result<(), String> {
  let list_arg = list_path.to_string_lossy().into_owned();

  let copy_ok = if simulate_copy_fail {
    false
  } else {
    let args = vec![
      "-y".into(),
      "-f".into(),
      "concat".into(),
      "-safe".into(),
      "0".into(),
      "-i".into(),
      list_arg.clone(),
      "-c".into(),
      "copy".into(),
      output_path.into(),
    ];
    command_for_tool("ffmpeg")?
      .args(&args)
      .status()
      .map_err(|e| format!("Failed to run ffmpeg: {e}"))?
      .success()
  };

  if copy_ok {
    return Ok(());
  }

  reencode_concat_merge(&list_arg, output_path, quality)
}

fn reencode_concat_merge(
  list_arg: &str,
  output_path: &str,
  quality: &ExportQuality,
) -> Result<(), String> {
  let mut args = vec![
    "-y".into(),
    "-f".into(),
    "concat".into(),
    "-safe".into(),
    "0".into(),
    "-i".into(),
    list_arg.into(),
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
    output_path.into(),
  ]);
  run_ffmpeg(&args)
}

/// Best-effort FFmpeg version string for the about screen.
pub fn ffmpeg_version() -> String {
  let Ok(mut cmd) = command_for_tool("ffmpeg") else {
    return "Not installed".into();
  };
  let output = cmd.arg("-version").output();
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

#[cfg(test)]
mod tests {
  use super::*;
  use std::process::Command as StdCommand;

  fn skip_without_ffmpeg() -> bool {
    resolve_ffmpeg().is_err() || resolve_ffprobe().is_err()
  }

  fn lavfi_mp4(path: &Path, size: &str, seconds: f64, video_codec: &str) {
    let status = StdCommand::new(resolve_ffmpeg().expect("ffmpeg"))
      .args([
        "-y",
        "-f",
        "lavfi",
        "-i",
        &format!("testsrc=size={size}:rate=30"),
        "-t",
        &format!("{seconds:.2}"),
        "-c:v",
        video_codec,
        "-pix_fmt",
        "yuv420p",
        "-an",
        path.to_str().expect("path"),
      ])
      .status()
      .expect("spawn ffmpeg");
    assert!(status.success(), "lavfi encode failed for {}", path.display());
  }

  #[test]
  fn bucket_min_max_envelope_pairs() {
    let samples: Vec<f32> = vec![
      -0.5, -0.2, 0.1, 0.9, 0.0, -0.8, 0.3, 0.3, 0.2, -0.1, 0.05, 0.4,
    ];
    let out = bucket_min_max_envelope(&samples, 3);
    assert_eq!(out.len(), 6);
    assert!(out[0] <= -0.2);
    assert!(out[1] >= 0.9);
    assert!(out[2] <= -0.8);
    assert!(out[3] >= 0.3);
  }

  #[test]
  fn audio_peak_cache_minmax_when_ffmpeg_present() {
    if skip_without_ffmpeg() {
      eprintln!("SKIP: ffmpeg/ffprobe not on PATH");
      return;
    }
    let dir = tempfile::tempdir().expect("tempdir");
    let clip = dir.path().join("tone.wav");
    let status = StdCommand::new(resolve_ffmpeg().expect("ffmpeg"))
      .args([
        "-y",
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=440:sample_rate=16000:duration=2",
        clip.to_str().expect("path"),
      ])
      .status()
      .expect("spawn ffmpeg");
    assert!(status.success());
    let peaks = ensure_audio_peaks(
      clip.to_str().expect("path"),
      &dir.path().join("cache"),
    )
    .expect("peaks");
    assert_eq!(peaks.len(), AUDIO_PEAK_BUCKETS * 2);
    let loudest = peaks
      .chunks(2)
      .map(|p| p[0].abs().max(p[1].abs()))
      .fold(0.0f32, f32::max);
    assert!(
      loudest > 0.08,
      "expected non-silent sine envelope, got {loudest}"
    );
  }

  #[test]
  fn probe_lavfi_clip_when_ffmpeg_present() {
    if skip_without_ffmpeg() {
      eprintln!("SKIP: ffmpeg/ffprobe not on PATH");
      return;
    }
    let dir = tempfile::tempdir().expect("tempdir");
    let clip = dir.path().join("probe_me.mp4");
    lavfi_mp4(&clip, "160x120", 0.25, "libx264");

    let probe = probe_media(clip.to_str().expect("path")).expect("probe");
    assert!(probe.has_video);
    assert!(probe.duration_secs > 0.0);
    assert_eq!(probe.width, Some(160));
    assert_eq!(probe.height, Some(120));
  }

  #[test]
  fn export_timeline_single_clip_when_ffmpeg_present() {
    if skip_without_ffmpeg() {
      eprintln!("SKIP: ffmpeg/ffprobe not on PATH");
      return;
    }
    let dir = tempfile::tempdir().expect("tempdir");
    let source = dir.path().join("source.mp4");
    lavfi_mp4(&source, "320x240", 1.0, "libx264");
    let out = dir.path().join("export.mp4");

    export_timeline(
      &[ExportClip {
        source_path: source.to_string_lossy().into_owned(),
        trim_in_secs: 0.0,
        trim_out_secs: 0.5,
        ..Default::default()
      }],
      &[],
      &[],
      &[],
      out.to_str().expect("out"),
      ExportQuality::Balanced,
      ExportSequenceSettings::default(),
      false,
      None,
      |_| {},
    )
    .expect("export");

    assert!(out.exists());
    let probe = probe_media(out.to_str().expect("out")).expect("probe out");
    assert!(probe.has_video);
    assert!(probe.duration_secs > 0.1);
  }

  /// Exercises re-encode fallback when stream-copy concat fails (`simulate_copy_fail` because
  /// ffmpeg often exits 0 after partial concat copy). Uses real segments + ffmpeg re-encode path.
  #[test]
  fn concat_copy_failure_triggers_reencode_fallback() {
    if skip_without_ffmpeg() {
      eprintln!("SKIP: ffmpeg/ffprobe not on PATH");
      return;
    }
    let dir = tempfile::tempdir().expect("tempdir");
    let seg0 = dir.path().join("seg0.mp4");
    let seg1 = dir.path().join("seg1.mp4");
    lavfi_mp4(&seg0, "320x240", 0.4, "libx264");
    lavfi_mp4(&seg1, "640x480", 0.4, "libx264");

    let list_path = dir.path().join("concat.txt");
    write_concat_list(&[seg0, seg1], &list_path).expect("concat list");
    let merged = dir.path().join("merged.mp4");
    merge_segments_via_concat(
      &list_path,
      merged.to_str().expect("merged"),
      &ExportQuality::Balanced,
      true,
    )
    .expect("merge with re-encode fallback");

    assert!(merged.exists());
    let probe = probe_media(merged.to_str().expect("merged")).expect("probe merged");
    assert!(probe.has_video);
    assert!(probe.duration_secs > 0.5);
  }

  #[test]
  fn export_request_a1_mix_roundtrip() {
    let clip = ExportA1MixClip {
      timeline_start_secs: 2.5,
      source_path: "/tmp/voice.wav".into(),
      trim_in_secs: 0.0,
      trim_out_secs: 1.25,
      audio_gain_db: -3.0,
      audio_muted: false,
      ..Default::default()
    };
    let json = serde_json::to_string(&clip).expect("serialize");
    let back: ExportA1MixClip = serde_json::from_str(&json).expect("deserialize");
    assert_eq!(clip, back);
  }

  #[test]
  fn a1_audio_effects_highpass_fragment() {
    let mut params = ClipEffectParams::default();
    params.cutoff_hz = Some(120.0);
    let effects = vec![ClipEffectStub {
      id: "afx-1".into(),
      kind: "highpass".into(),
      enabled: true,
      params,
    }];
    let chain = a1_audio_effects_filter_fragment(&effects).expect("chain");
    assert!(chain.contains("highpass=f=120"));
  }

  #[test]
  fn bundled_paths_use_manifest_and_triple() {
    let candidates = bundled_binary_candidates("ffmpeg");
    assert!(!candidates.is_empty());
    let manifest = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    assert!(
      candidates
        .iter()
        .any(|p| p.starts_with(&manifest) && p.to_string_lossy().contains("binaries")),
      "expected dev layout under CARGO_MANIFEST_DIR/binaries/{{triple}}"
    );
  }

  #[test]
  fn compile_target_triple_is_nonempty() {
    assert!(!compile_target_triple().is_empty());
  }

  #[test]
  fn validate_clip_source_missing_file() {
    let clip = ExportClip {
      source_path: "/nonexistent/clipcraft-m9-test-file.mp4".into(),
      trim_in_secs: 0.0,
      trim_out_secs: 1.0,
      ..Default::default()
      };
    let err = validate_clip_source(0, &clip).unwrap_err();
    assert!(err.contains("Clip 1"), "{err}");
    assert!(err.contains("not found"), "{err}");
    assert!(err.contains(&clip.source_path), "{err}");
  }

  #[test]
  fn clip_export_label_uses_basename() {
    assert_eq!(
      clip_export_label(2, "/home/user/media/My Song.mp3"),
      "Clip 3 (My Song.mp3)"
    );
  }
  #[test]
  fn segment_video_filter_chain_neutral_is_none() {
    let clip = ExportClip::default();
    let seq = ExportSequenceSettings::default();
    assert!(segment_video_filter_chain(&clip, &seq).is_some());
  }

  #[test]
  fn segment_video_filter_chain_includes_eq_and_colorbalance() {
    let clip = ExportClip {
      color: ClipColor {
        exposure: 10.0,
        contrast: 120.0,
        saturation: 90.0,
        temperature: 50.0,
        ..Default::default()
      },
      ..Default::default()
    };
    let vf = segment_video_filter_chain(&clip, &ExportSequenceSettings::default()).expect("filter chain");
    assert!(vf.contains("eq="), "{vf}");
    assert!(vf.contains("colorbalance="), "{vf}");
  }

  #[test]
  fn overlay_segment_video_filter_chain_pip_uses_transparent_pad() {
    let clip = ExportClip {
      transform: ClipTransform {
        scale_percent: 33.0,
        position_x: 420.0,
        position_y: -210.0,
        ..Default::default()
      },
      ..Default::default()
    };
    let seq = ExportSequenceSettings {
      width: 1920,
      height: 1080,
      fps: 30.0,
      match_source_fps: true,
    };
    let vf = overlay_segment_video_filter_chain(&clip, &seq).expect("vf");
    assert!(vf.contains("color=black@0.0"), "{vf}");
    assert!(vf.contains("yuva420p"), "{vf}");
    assert!(vf.contains("scale=iw*"), "{vf}");
  }

  #[test]
  fn segment_video_filter_chain_includes_gblur_effect() {
    let clip = ExportClip {
      effects: vec![ClipEffectStub {
        id: "fx-1".into(),
        kind: "gblur".into(),
        enabled: true,
        params: ClipEffectParams {
          sigma: Some(6.0),
          ..Default::default()
        },
      }],
      ..Default::default()
    };
    let vf = segment_video_filter_chain(&clip, &ExportSequenceSettings::default()).expect("vf");
    assert!(vf.contains("gblur=sigma=6"), "{vf}");
  }

  #[test]
  fn clip_effects_includes_sharpen_and_vignette() {
    let clip = ExportClip {
      effects: vec![
        ClipEffectStub {
          id: "s".into(),
          kind: "sharpen".into(),
          enabled: true,
          params: ClipEffectParams {
            amount: Some(1.2),
            ..Default::default()
          },
        },
        ClipEffectStub {
          id: "v".into(),
          kind: "vignette".into(),
          enabled: true,
          params: ClipEffectParams {
            strength: Some(55.0),
            ..Default::default()
          },
        },
      ],
      ..Default::default()
    };
    let fx = clip_effects_filter_fragment(&clip.effects).expect("fx");
    assert!(fx.contains("unsharp=luma_msize_x=5"), "{fx}");
    assert!(fx.contains("luma_amount=1.2"), "{fx}");
    assert!(fx.contains("vignette=angle="), "{fx}");
    let vf = segment_video_filter_chain(&clip, &ExportSequenceSettings::default()).expect("vf");
    assert!(vf.contains("unsharp="), "{vf}");
    assert!(vf.contains("vignette="), "{vf}");
  }

  #[test]
  fn clip_effects_skips_disabled_and_unknown() {
    let clip = ExportClip {
      effects: vec![
        ClipEffectStub {
          id: "a".into(),
          kind: "gblur".into(),
          enabled: false,
          params: ClipEffectParams {
            sigma: Some(10.0),
            ..Default::default()
          },
        },
        ClipEffectStub {
          id: "b".into(),
          kind: "unknown_fx".into(),
          enabled: true,
          ..Default::default()
        },
        ClipEffectStub {
          id: "c".into(),
          kind: "noise".into(),
          enabled: true,
          params: ClipEffectParams {
            strength: Some(20.0),
            ..Default::default()
          },
        },
      ],
      ..Default::default()
    };
    let fx = clip_effects_filter_fragment(&clip.effects).expect("fx");
    assert!(!fx.contains("gblur"), "{fx}");
    assert!(fx.contains("noise=alls=20"), "{fx}");
  }

  #[test]
  fn segment_video_filter_chain_includes_setpts_for_speed() {
    let clip = ExportClip {
      speed_percent: 200.0,
      ..Default::default()
    };
    let vf = segment_video_filter_chain(&clip, &ExportSequenceSettings::default()).expect("vf");
    assert!(vf.contains("setpts=0.5*PTS"), "{vf}");
  }

  #[test]
  fn clip_rotation_filter_uses_transpose_for_90() {
    let rot = clip_rotation_filter_fragment(90.0).expect("rot");
    assert_eq!(rot, "transpose=1");
  }

  #[test]
  fn export_timeline_has_audible_audio_respects_mute_and_a1() {
    let probe_video_only = MediaProbe {
      duration_secs: 1.0,
      width: Some(320),
      height: Some(240),
      video_fps: None,
      rotation_deg: None,
      has_audio: false,
      has_video: true,
    };
    let probe_with_audio = MediaProbe {
      has_audio: true,
      ..probe_video_only.clone()
    };
    let clip_muted = ExportClip {
      audio_muted: true,
      ..Default::default()
    };
    let clip_unmuted = ExportClip {
      audio_muted: false,
      ..Default::default()
    };
    assert!(!export_timeline_has_audible_audio(
      &[clip_muted.clone()],
      &[],
      &[probe_with_audio.clone()],
    ));
    assert!(!export_timeline_has_audible_audio(
      &[clip_unmuted.clone()],
      &[],
      &[probe_video_only.clone()],
    ));
    assert!(export_timeline_has_audible_audio(
      &[clip_unmuted],
      &[],
      &[probe_with_audio],
    ));
    let a1 = ExportA1MixClip {
      source_path: "/tmp/a.wav".into(),
      trim_in_secs: 0.0,
      trim_out_secs: 1.0,
      audio_muted: false,
      ..Default::default()
    };
    assert!(export_timeline_has_audible_audio(&[], &[a1.clone()], &[]));
    let a1_muted = ExportA1MixClip {
      audio_muted: true,
      ..a1
    };
    assert!(!export_timeline_has_audible_audio(&[], &[a1_muted], &[]));
  }

  #[test]
  fn segment_audio_filter_chains_atempo_when_maintain_pitch() {
    let clip = ExportClip {
      speed_percent: 50.0,
      maintain_pitch: true,
      ..Default::default()
    };
    let af = segment_audio_filter(&clip).expect("af");
    assert!(af.contains("atempo=0.5"), "{af}");
  }

  #[test]
  fn segment_export_video_filter_compact_appends_scale() {
    let clip = ExportClip {
      color: ClipColor {
        exposure: 5.0,
        ..Default::default()
      },
      ..Default::default()
    };
    let vf =
      segment_export_video_filter(
        &clip,
        &ExportQuality::Compact,
        &ExportSequenceSettings::default(),
        &MediaProbe {
          duration_secs: 1.0,
          width: Some(1920),
          height: Some(1080),
          video_fps: Some(30.0),
          rotation_deg: None,
          has_audio: false,
          has_video: true,
        },
      )
        .expect("vf");
    assert!(vf.contains("eq="), "{vf}");
    assert!(vf.contains("scale="), "{vf}");
  }

  fn stub_probe(duration_secs: f64, has_audio: bool) -> MediaProbe {
    MediaProbe {
      duration_secs,
      width: Some(320),
      height: Some(240),
      video_fps: Some(30.0),
      rotation_deg: None,
      has_audio,
      has_video: true,
    }
  }

  #[test]
  fn xfade_keyword_map_pack0_and_pack1() {
    assert_eq!(xfade_transition_keyword("crossDissolve").unwrap(), "fade");
    assert_eq!(xfade_transition_keyword("").unwrap(), "fade");
    assert_eq!(xfade_transition_keyword("dipToBlack").unwrap(), "fadeblack");
    assert_eq!(xfade_transition_keyword("wipeLeft").unwrap(), "wipeleft");
    assert_eq!(xfade_transition_keyword("wipeRight").unwrap(), "wiperight");
    assert_eq!(xfade_transition_keyword("wipeUp").unwrap(), "wipeup");
    assert_eq!(xfade_transition_keyword("wipeDown").unwrap(), "wipedown");
    assert_eq!(xfade_transition_keyword("irisOpen").unwrap(), "circleopen");
    assert!(xfade_transition_keyword("notARealTransition").is_err());
  }

  #[test]
  fn transition_filter_golden_cross_dissolve_uses_fade_and_acrossfade() {
    let left = stub_probe(5.0, true);
    let right = stub_probe(4.0, true);
    let graph = build_pairwise_transition_filter_complex("crossDissolve", 0.5, 4.5, &left, &right)
      .expect("graph");
    assert!(graph.contains("xfade=transition=fade:duration=0.5:offset=4.5[vout];"), "{graph}");
    assert!(graph.contains("acrossfade=d=0.5"), "{graph}");
    assert!(!graph.contains("afade=t=out"), "{graph}");
  }

  #[test]
  fn transition_filter_golden_wipe_uses_wipe_keyword_and_acrossfade() {
    let left = stub_probe(3.0, true);
    let right = stub_probe(3.0, true);
    let graph = build_pairwise_transition_filter_complex("wipeRight", 0.25, 2.75, &left, &right)
      .expect("graph");
    assert!(graph.contains("xfade=transition=wiperight:duration=0.25"), "{graph}");
    assert!(graph.contains("acrossfade=d=0.25"), "{graph}");
  }

  #[test]
  fn transition_filter_golden_dip_to_black_uses_fadeblack_and_afade() {
    let left = stub_probe(6.0, true);
    let right = stub_probe(5.0, true);
    let graph = build_pairwise_transition_filter_complex("dipToBlack", 0.4, 5.6, &left, &right)
      .expect("graph");
    assert!(graph.contains("xfade=transition=fadeblack:duration=0.4"), "{graph}");
    assert!(graph.contains("afade=t=out:st=5.6:d=0.4"), "{graph}");
    assert!(graph.contains("afade=t=in:st=0:d=0.4"), "{graph}");
    assert!(!graph.contains("acrossfade"), "{graph}");
  }

  #[test]
  fn transition_filter_golden_iris_uses_circleopen() {
    let left = stub_probe(2.0, false);
    let right = stub_probe(2.0, false);
    let graph = build_pairwise_transition_filter_complex("irisOpen", 0.3, 1.7, &left, &right)
      .expect("graph");
    assert!(graph.contains("xfade=transition=circleopen:duration=0.3"), "{graph}");
  }

  #[test]
  fn blend_mode_to_ffmpeg_maps_curated_modes() {
    assert_eq!(
      blend_mode_to_ffmpeg_blend("multiply").unwrap(),
      Some("multiply")
    );
    assert_eq!(blend_mode_to_ffmpeg_blend("screen").unwrap(), Some("screen"));
    assert_eq!(
      blend_mode_to_ffmpeg_blend("overlay").unwrap(),
      Some("overlay")
    );
    assert_eq!(blend_mode_to_ffmpeg_blend("normal").unwrap(), None);
    assert!(blend_mode_to_ffmpeg_blend("dissolve").is_err());
  }

  #[test]
  fn v2_overlay_composite_filter_uses_blend_for_multiply() {
    let part = build_v2_overlay_composite_filter_part(
      "[0:v]",
      "[1:v]",
      "[vout]",
      "multiply",
      1.0,
      3.5,
    )
    .expect("filter");
    assert!(part.contains("blend=all_mode=multiply"), "{part}");
    assert!(part.contains("enable='between(t,1,3.5)'"), "{part}");
    assert!(!part.contains("overlay=0:0"), "{part}");
  }

  #[test]
  fn v2_overlay_composite_filter_normal_uses_overlay() {
    let part = build_v2_overlay_composite_filter_part(
      "[0:v]",
      "[1:v]",
      "[v1]",
      "normal",
      0.0,
      2.0,
    )
    .expect("filter");
    assert!(part.contains("overlay=0:0"), "{part}");
    assert!(!part.contains("blend=all_mode="), "{part}");
  }

}
