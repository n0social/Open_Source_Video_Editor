import { useEffect, useState } from "react";
import { fetchAudioPeaks, isTauri } from "../lib/tauri";

const cache = new Map<string, Float32Array>();

function cacheKey(path: string): string {
  return path;
}

export function useAudioPeaks(sourcePath: string | undefined): Float32Array | null {
  const [peaks, setPeaks] = useState<Float32Array | null>(null);

  useEffect(() => {
    if (!sourcePath) {
      setPeaks(null);
      return;
    }
    const key = cacheKey(sourcePath);
    const hit = cache.get(key);
    if (hit) {
      setPeaks(hit);
      return;
    }
    /* Browser-only dev: peaks need local file decode via Tauri/FFmpeg; show placeholder strip. */
    if (!isTauri()) {
      setPeaks(null);
      return;
    }
    let cancelled = false;
    void fetchAudioPeaks(sourcePath).then((data) => {
      if (cancelled) return;
      const arr = new Float32Array(data);
      cache.set(key, arr);
      setPeaks(arr);
    }).catch(() => {
      if (!cancelled) setPeaks(null);
    });
    return () => {
      cancelled = true;
    };
  }, [sourcePath]);

  return peaks;
}