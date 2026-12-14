import { useEffect, useRef } from "react";

type Props = {
  /** 0…1 per channel (L, R). */
  levels: [number, number];
  className?: string;
};

export function PeakMeter({ levels, className = "" }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const barH = (h - 4) / 2;
    ctx.clearRect(0, 0, w, h);
    const drawBar = (y: number, level: number) => {
      const fill = Math.max(0, Math.min(1, level));
      ctx.fillStyle = "rgba(40, 44, 52, 0.9)";
      ctx.fillRect(0, y, w, barH);
      const hue = fill > 0.85 ? 0 : fill > 0.65 ? 42 : 130;
      ctx.fillStyle = `hsl(${hue}, 70%, 48%)`;
      ctx.fillRect(0, y, Math.max(1, fill * w), barH);
    };
    drawBar(0, levels[0]);
    drawBar(barH + 4, levels[1]);
  }, [levels]);

  return (
    <canvas
      ref={canvasRef}
      className={`peak-meter ${className}`.trim()}
      width={56}
      height={28}
      role="meter"
      aria-label="Stereo peak level"
    />
  );
}