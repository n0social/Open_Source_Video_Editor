import { useEffect, useRef, useState } from "react";

const elementSources = new WeakMap<HTMLMediaElement, MediaElementAudioSourceNode>();

let sharedAudioContext: AudioContext | null = null;

function meterAudioContext(): AudioContext {
  if (!sharedAudioContext || sharedAudioContext.state === "closed") {
    sharedAudioContext = new AudioContext();
  }
  return sharedAudioContext;
}

function peakFromAnalyser(analyser: AnalyserNode): number {
  const buf = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(buf);
  let peak = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i]);
    if (a > peak) peak = a;
  }
  return peak;
}

/**
 * Tap a media element through Web Audio for stereo peak levels (0…1).
 */
export function useStereoPeakMeter(
  mediaEl: HTMLMediaElement | null,
  enabled: boolean,
  mediaKey: string,
): [number, number] {
  const [levels, setLevels] = useState<[number, number]>([0, 0]);
  const rafRef = useRef(0);

  useEffect(() => {
    if (!enabled || !mediaEl) {
      setLevels([0, 0]);
      return;
    }

    let disposed = false;
    const ctx = meterAudioContext();
    let source = elementSources.get(mediaEl);
    if (!source) {
      try {
        source = ctx.createMediaElementSource(mediaEl);
        elementSources.set(mediaEl, source);
      } catch {
        setLevels([0, 0]);
        return;
      }
    }
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    try {
      source.connect(analyser);
      analyser.connect(ctx.destination);
    } catch {
      setLevels([0, 0]);
      return () => {
        disposed = true;
      };
    }

    const tick = () => {
      if (disposed) return;
      try {
        const peak = peakFromAnalyser(analyser);
        const next: [number, number] = [peak, peak];
        setLevels((prev) =>
          next[0] > prev[0] ? next : [prev[0] * 0.9, prev[1] * 0.9],
        );
      } catch {
        setLevels([0, 0]);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    void ctx.resume().catch(() => undefined);
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafRef.current);
      analyser.disconnect();
    };
  }, [enabled, mediaEl, mediaKey]);

  return levels;
}