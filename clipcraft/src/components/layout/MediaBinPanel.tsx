import { useState } from "react";
import type { MediaAsset } from "../../types";
import { TemplatesTabPanel } from "./TemplatesTabPanel";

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
}: MediaBinPanelProps) {
  const draggableSet = new Set(draggableAssetIds ?? []);
  const [tab, setTab] = useState<"media" | "templates">("media");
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
      <div className="tab-strip" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "media"}
          className={`tab-strip__tab ${tab === "media" ? "tab-strip__tab--active" : ""}`}
          onClick={() => setTab("media")}
        >
          Project Media
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "templates"}
          className={`tab-strip__tab ${tab === "templates" ? "tab-strip__tab--active" : ""}`}
          title="Starter templates — preview after V1.2"
          onClick={() => setTab("templates")}
        >
          Templates
        </button>
      </div>
      {tab === "media" ? (
        <>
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
                const draggable = selectable && draggableSet.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`media-card ${showPlaceholders ? "media-card--placeholder" : ""} ${selected ? "media-card--selected" : ""} ${draggable ? "media-card--draggable" : ""}`}
                    role="listitem"
                    disabled={!selectable}
                    aria-pressed={selectable ? selected : undefined}
                    draggable={draggable}
                    title={
                      selectable
                        ? `${item.name} — click to load source monitor`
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
                    </div>
                    <span className="media-card__label">{item.name}</span>
                  </button>
                );
              })
            )}
          </div>
        </>
      ) : (
        <TemplatesTabPanel />
      )}
    </aside>
  );
}