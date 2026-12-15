import { useState } from "react";
import type { MediaAsset } from "../../types";

const PLACEHOLDER_ITEMS = [
  { id: "placeholder-beach", name: "Beach_01.mp4", kind: "video" as const },
  { id: "placeholder-tropical", name: "Tropical_View.mp4", kind: "video" as const },
  { id: "placeholder-surfing", name: "Surfing.mp4", kind: "video" as const },
  { id: "placeholder-promo", name: "Promo_Sting.mov", kind: "video" as const },
  { id: "placeholder-music", name: "Background_Music.mp3", kind: "audio" as const },
];

export type MediaBinPanelProps = {
  assets?: MediaAsset[];
  selectedAssetId?: string | null;
  onSelectAsset?: (assetId: string) => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  onImport?: () => void;
  /** Import files into the bin without appending timeline clips. */
  onImportToBinOnly?: () => void;
  draggableAssetIds?: string[];
  offlineAssetIds?: ReadonlySet<string>;
};

export const BIN_ASSET_DRAG_MIME = "application/x-clipcraft-asset-id";

export function MediaBinPanel({
  assets = [],
  selectedAssetId = null,
  onSelectAsset,
  searchQuery: controlledQuery,
  onSearchChange,
  onImport,
  onImportToBinOnly,
  draggableAssetIds,
  offlineAssetIds,
}: MediaBinPanelProps) {
  const draggableSet = new Set(draggableAssetIds ?? []);
  const offlineSet = offlineAssetIds ?? new Set<string>();
  const [localQuery, setLocalQuery] = useState("");
  const query = controlledQuery ?? localQuery;
  const setQuery = (q: string) => {
    onSearchChange?.(q);
    if (controlledQuery === undefined) setLocalQuery(q);
  };

  const hasImportedAssets = assets.length > 0;
  const imported = assets
    .filter((a) => !query || a.name.toLowerCase().includes(query.toLowerCase()))
    .map((a) => ({
      id: a.id,
      name: a.name,
      kind: a.hasVideo ? ("video" as const) : ("audio" as const),
    }));

  const showPlaceholders = !hasImportedAssets;
  const placeholderItems = showPlaceholders
    ? PLACEHOLDER_ITEMS.filter(
        (p) => !query || p.name.toLowerCase().includes(query.toLowerCase()),
      )
    : [];
  const items = showPlaceholders ? placeholderItems : imported;

  return (
    <aside className="media-bin" aria-label="Project media">
      <div className="media-bin__search">
        <span className="media-bin__search-icon" aria-hidden>
          ⌕
        </span>
        <input
          type="search"
          placeholder="Search media…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search media"
        />
        {(onImport || onImportToBinOnly) && (
          <span className="media-bin__import-actions">
            {onImportToBinOnly && (
              <button
                type="button"
                className="btn btn--compact"
                onClick={onImportToBinOnly}
                title="Import to bin only (no timeline clip)"
                aria-label="Import to bin only"
              >
                ⊕
              </button>
            )}
            {onImport && (
              <button
                type="button"
                className="btn btn--compact media-bin__import"
                onClick={onImport}
                title="Import and append to timeline"
                aria-label="Import media to timeline"
              >
                +
              </button>
            )}
          </span>
        )}
      </div>
      {showPlaceholders && placeholderItems.length > 0 && (
        <p className="media-bin__samples-label muted small">Samples</p>
      )}
      <div className="media-bin__grid" role="list">
        {items.length === 0 && hasImportedAssets ? (
          <p className="media-bin__empty muted small">No media matches your search.</p>
        ) : (
          items.map((item) => {
            const selectable = !showPlaceholders && !!onSelectAsset;
            const selected = selectable && selectedAssetId === item.id;
            const offline = selectable && offlineSet.has(item.id);
            const draggable = selectable && draggableSet.has(item.id) && !offline;
            return (
              <button
                key={item.id}
                type="button"
                className={`media-card ${showPlaceholders ? "media-card--placeholder" : ""} ${selected ? "media-card--selected" : ""} ${draggable ? "media-card--draggable" : ""} ${offline ? "media-card--offline" : ""}`}
                role="listitem"
                disabled={!selectable}
                aria-pressed={selectable ? selected : undefined}
                draggable={draggable}
                title={
                  selectable
                    ? offline
                      ? `${item.name} — offline (file missing). Relink or remove from timeline.`
                      : `${item.name} — click to load source monitor`
                    : item.name
                }
                onDoubleClick={() => {
                  if (selectable) onSelectAsset?.(item.id);
                }}
                onClick={() => {
                  if (selectable) onSelectAsset(item.id);
                }}
                onDragStart={(ev) => {
                  if (!draggable) return;
                  ev.dataTransfer.setData(BIN_ASSET_DRAG_MIME, item.id);
                  ev.dataTransfer.effectAllowed = "copy";
                }}
              >
                <div
                  className={`media-card__thumb ${item.kind === "audio" ? "media-card__thumb--audio" : ""}`}
                >
                  {item.kind === "audio" ? "♪" : ""}
                  {offline ? (
                    <span className="media-card__offline-badge" aria-label="Offline media">
                      Offline
                    </span>
                  ) : null}
                </div>
                <span className="media-card__label">{item.name}</span>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}