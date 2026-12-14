/** Default horizontal scale: 80px per timeline second at 100% zoom. */
export const BASE_PX_PER_SEC = 80;

export const TIMELINE_ZOOM_MIN = 25;
export const TIMELINE_ZOOM_MAX = 300;

export function pxPerSecFromZoomPercent(zoomPercent: number): number {
  const clamped = Math.min(TIMELINE_ZOOM_MAX, Math.max(TIMELINE_ZOOM_MIN, zoomPercent));
  return BASE_PX_PER_SEC * (clamped / 100);
}

export function zoomPercentFromWheel(deltaY: number, currentPercent: number): number {
  const step = deltaY > 0 ? -10 : 10;
  return Math.min(TIMELINE_ZOOM_MAX, Math.max(TIMELINE_ZOOM_MIN, currentPercent + step));
}