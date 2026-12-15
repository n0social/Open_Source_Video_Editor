//! Shared timeline clip video schema (v1). See `clipcraft/src/CLIP_SCHEMA.md`.
//! Transform / opacity export wiring: B-1.13-06 / B-1.13-08 (see `ffmpeg.rs`).

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct ClipTransform {
  pub scale_percent: f64,
  pub position_x: f64,
  pub position_y: f64,
  pub rotation_deg: f64,
  pub anchor_x: f64,
  pub anchor_y: f64,
}

impl Default for ClipTransform {
  fn default() -> Self {
    Self {
      scale_percent: 100.0,
      position_x: 0.0,
      position_y: 0.0,
      rotation_deg: 0.0,
      anchor_x: 0.5,
      anchor_y: 0.5,
    }
  }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct ClipColor {
  pub exposure: f64,
  pub contrast: f64,
  pub saturation: f64,
  pub temperature: f64,
}

impl Default for ClipColor {
  fn default() -> Self {
    Self {
      exposure: 0.0,
      contrast: 100.0,
      saturation: 100.0,
      temperature: 0.0,
    }
  }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Default)]
#[serde(default)]
pub struct ClipEffectParams {
  pub sigma: Option<f64>,
  pub amount: Option<f64>,
  pub strength: Option<f64>,
  pub block_size: Option<f64>,
  pub levels: Option<f64>,
  pub left_percent: Option<f64>,
  pub right_percent: Option<f64>,
  pub top_percent: Option<f64>,
  pub bottom_percent: Option<f64>,
  pub cutoff_hz: Option<f64>,
  pub threshold_db: Option<f64>,
  pub ratio: Option<f64>,
}

/// Stacked clip effect (Pack 1+); applied after transform/color on export.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(default)]
pub struct ClipEffectStub {
  pub id: String,
  pub kind: String,
  #[serde(default = "default_effect_enabled")]
  pub enabled: bool,
  #[serde(default)]
  pub params: ClipEffectParams,
}

impl Default for ClipEffectStub {
  fn default() -> Self {
    Self {
      id: String::new(),
      kind: String::new(),
      enabled: default_effect_enabled(),
      params: ClipEffectParams::default(),
    }
  }
}

fn default_effect_enabled() -> bool {
  true
}

#[cfg(test)]
mod tests {
  use super::*;
  use crate::ffmpeg::ExportClip;

  #[test]
  fn export_clip_deserializes_legacy_trim_only_payload() {
    let json = r#"{
      "source_path": "/tmp/a.mp4",
      "trim_in_secs": 0.0,
      "trim_out_secs": 1.0
    }"#;
    let clip: ExportClip = serde_json::from_str(json).expect("deserialize");
    assert_eq!(clip.transform, ClipTransform::default());
    assert_eq!(clip.color, ClipColor::default());
    assert!(clip.effects.is_empty());
  }

  #[test]
  fn export_clip_roundtrip_includes_color_and_transform() {
    let clip = ExportClip {
      source_path: "/tmp/a.mp4".into(),
      trim_in_secs: 0.1,
      trim_out_secs: 2.0,
      transform: ClipTransform {
        scale_percent: 120.0,
        ..Default::default()
      },
      color: ClipColor {
        exposure: 10.0,
        ..Default::default()
      },
      effects: vec![ClipEffectStub {
        id: "fx-1".into(),
        kind: "blur".into(),
        enabled: false,
        params: ClipEffectParams::default(),
      }],
      ..Default::default()
    };
    let json = serde_json::to_string(&clip).expect("serialize");
    let again: ExportClip = serde_json::from_str(&json).expect("deserialize");
    assert_eq!(clip, again);
  }
}