import { useEffect, useState } from "react";
import { fetchAudioPeaks, isTauri } from "../lib/tauri";

const cache = new Map<string, Float32Array>();

function cacheKey(path: string): string {
  return path;
}

export type AudioPeaksState = {
  peaks: Float32Array | null;
  status: "idle" | "loading" | "ready" | "error" | "unavailable";
};

/** Warm FFmpeg peak cache when clips are placed (desktop only). */
export function prefetchAudioPeaks(sourcePath: string): void {
  if (!sourcePath || !isTauri()) return;
  const key = cacheKey(sourcePath);
  if (cache.has(key)) return;
  void fetchAudioPeaks(sourcePath)
    .then((data) => {
      cache.set(key, new Float32Array(data));
    })
    .catch(() => undefined);
}

export function useAudioPeaks(sourcePath: string | undefined): AudioPeaksState {
  const [state, setState] = useState<AudioPeaksState>({ peaks: null, status: "idle" });

  useEffect(() => {
    if (!sourcePath) {
      setState({ peaks: null, status: "idle" });
      return;
    }
    const key = cacheKey(sourcePath);
    const hit = cache.get(key);
    if (hit) {
      setState({ peaks: hit, status: "ready" });
      return;
    }
    if (!isTauri()) {
      setState({ peaks: null, status: "unavailable" });
      return;
    }
    let cancelled = false;
    setState({ peaks: null, status: "loading" });
    void fetchAudioPeaks(sourcePath)
      .then((data) => {
        if (cancelled) return;
        const arr = new Float32Array(data);
        cache.set(key, arr);
        setState({ peaks: arr, status: "ready" });
      })
      .catch(() => {
        if (!cancelled) setState({ peaks: null, status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [sourcePath]);

  return state;
}