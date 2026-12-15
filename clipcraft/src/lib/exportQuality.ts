import type { ExportQuality } from "../types";

/** User-facing summary for each export preset (resolution + encoder tuning). */
export const EXPORT_QUALITY_HINT: Record<ExportQuality, string> = {
  high:
    "Full sequence resolution · H.264 CRF 18 (larger file, highest detail).",
  balanced:
    "Full sequence resolution · H.264 CRF 23 (default balance of size and quality).",
  compact:
    "720p cap (max width 1280px, height scales with aspect) · H.264 CRF 28 (smaller file).",
};

export const EXPORT_QUALITY_OPTION_LABEL: Record<ExportQuality, string> = {
  high: "High — full res · CRF 18",
  balanced: "Balanced — full res · CRF 23",
  compact: "Compact — 720p cap · CRF 28",
};