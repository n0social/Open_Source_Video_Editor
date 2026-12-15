import { useMemo } from "react";
import { useAudioPeaks } from "../../hooks/useAudioPeaks";
import { resamplePeaksToColumns } from "../../lib/waveformPeaks";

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
  const { peaks, status } = useAudioPeaks(sourcePath);

  const pathD = useMemo(() => {
    if (!peaks || peaks.length < 4 || widthPx < 2 || heightPx < 4) return "";

    const fullDur = Math.max(sourceDurationSecs, 0.001);
    const bucketCount = Math.floor(peaks.length / 2);
    const startBucket = Math.floor((trimIn / fullDur) * bucketCount);
    const endBucket = Math.ceil((trimOut / fullDur) * bucketCount);
    const columns = resamplePeaksToColumns(
      peaks,
      startBucket,
      endBucket,
      Math.max(1, Math.floor(widthPx)),
    );
    if (columns.length === 0) return "";

    const midY = heightPx / 2;
    const halfH = midY - 1;
    const step = widthPx / columns.length;
    let d = "";
    for (let i = 0; i < columns.length; i++) {
      const { min, max } = columns[i]!;
      const yTop = midY - max * halfH;
      const yBot = midY - min * halfH;
      if (Math.abs(yTop - yBot) < 0.35) continue;
      const x = i * step + step * 0.5;
      d += `M ${x.toFixed(2)} ${yTop.toFixed(2)} L ${x.toFixed(2)} ${yBot.toFixed(2)} `;
    }
    return d.trim();
  }, [peaks, trimIn, trimOut, widthPx, heightPx, sourceDurationSecs]);

  if (!pathD) {
    const loading = status === "loading";
    return (
      <div
        className={`waveform-strip waveform-strip--placeholder${loading ? " waveform-strip--loading" : ""}`}
        style={{ width: widthPx, height: heightPx }}
        aria-hidden
        aria-busy={loading}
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
      <path d={pathD} className="waveform-strip__trace" />
    </svg>
  );
}