import { useEffect, useMemo, useState } from "react";
import type { MediaAsset } from "../types";
import { extractClipThumbnail, isTauri } from "../lib/tauri";

/**
 * B-1.4-05: timeline clip thumbnails (first frame). Loads via Tauri/ffmpeg when available;
 * browser preview keeps placeholders until B-1.0-21 bin cache lands.
 */
export function useClipThumbnails(assets: MediaAsset[]): Record<string, string | null> {
  const [map, setMap] = useState<Record<string, string | null>>({});
  const assetKey = useMemo(() => assets.map((a) => a.id).join("|"), [assets]);

  useEffect(() => {
    if (!isTauri()) return;
    let cancelled = false;
    const unique = [...new Map(assets.map((a) => [a.id, a])).values()];
    for (const asset of unique) {
      if (!asset.hasVideo || !asset.path) continue;
      void extractClipThumbnail(asset.path, 0.1).then((src) => {
        if (cancelled || !src) return;
        setMap((prev) => (prev[asset.id] ? prev : { ...prev, [asset.id]: src }));
      });
    }
    return () => {
      cancelled = true;
    };
  }, [assetKey, assets]);

  return map;
}