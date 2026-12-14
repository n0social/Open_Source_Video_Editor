import { useMemo } from "react";
import { useAudioPeaks } from "../../hooks/useAudioPeaks";

type WaveformStripProps = {
  sourcePath: string;
  sourceDurationSecs: number;
  trimIn: number;
  trimOut: number;
  widthPx: number;
  heightPx: number;
};

export function WaveformStrip({
  sourcePath,
  sourceDurationSecs,
  trimIn,
  trimOut,
  widthPx,
  heightPx,
}: WaveformStripProps) {
  const peaks = useAudioPeaks(sourcePath);
  const pathD = useMemo(() => {
    if (!peaks || peaks.length < 2 || widthPx < 2) return "";
    const fullDur = Math.max(sourceDurationSecs, 0.001);
    const startIdx = Math.floor((trimIn / fullDur) * peaks.length);
    const endIdx = Math.ceil((trimOut / fullDur) * peaks.length);
    const slice = peaks.slice(
      Math.max(0, Math.min(startIdx, peaks.length - 1)),
      Math.max(1, Math.min(endIdx, peaks.length)),
    );
    if (slice.length < 2) return "";
    const midY = heightPx / 2;
    const step = widthPx / (slice.length - 1);
    let d = `M 0 ${midY}`;
    for (let i = 0; i < slice.length; i++) {
      const amp = Math.min(1, slice[i] ?? 0);
      const x = i * step;
      const yTop = midY - amp * (midY - 2);
      d += ` L ${x} ${yTop}`;
    }
    for (let i = slice.length - 1; i >= 0; i--) {
      const amp = Math.min(1, slice[i] ?? 0);
      const x = i * step;
      const yBot = midY + amp * (midY - 2);
      d += ` L ${x} ${yBot}`;
    }
    d += " Z";
    return d;
  }, [peaks, trimIn, trimOut, widthPx, heightPx]);

  if (!pathD) {
    return (
      <div
        className="waveform-strip waveform-strip--placeholder"
        style={{ width: widthPx, height: heightPx }}
        aria-hidden
      />
    );
  }

  return (
    <svg
      className="waveform-strip"
      width={widthPx}
      height={heightPx}
      viewBox={`0 0 ${widthPx} ${heightPx}`}
      preserveAspectRatio="none"
      aria-hidden
    >
      <path d={pathD} className="waveform-strip__fill" />
    </svg>
  );
}