import { displayKeys, shortcutsByCategory, type ShortcutCategory } from "../lib/shortcuts";

export type ShortcutOverlayProps = {
  open: boolean;
  onClose: () => void;
};

const CATEGORY_ORDER: ShortcutCategory[] = [
  "Transport",
  "Editing",
  "Source",
  "Project",
  "Help",
];

export function ShortcutOverlay({ open, onClose }: ShortcutOverlayProps) {
  if (!open) return null;

  const platformMac =
    typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
  const byCategory = shortcutsByCategory();

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="modal-card shortcut-overlay"
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcut-overlay-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="shortcut-overlay-title" className="modal-card__title">
          Keyboard shortcuts
        </h2>
        <p className="muted small shortcut-overlay__intro">
          Press <kbd>?</kbd> to toggle this panel. Shortcuts are disabled while typing in text fields.
        </p>
        <div className="shortcut-overlay__scroll">
          {CATEGORY_ORDER.map((category) => {
            const entries = byCategory.get(category);
            if (!entries?.length) return null;
            return (
              <section key={category} className="shortcut-overlay__section">
                <h3 className="shortcut-overlay__category">{category}</h3>
                <ul className="shortcut-overlay__list">
                  {entries.map((entry) => (
                    <li key={entry.id} className="shortcut-overlay__row">
                      <span className="shortcut-overlay__label">{entry.label}</span>
                      <span className="shortcut-overlay__keys">
                        {displayKeys(entry, platformMac).map((token, i) => (
                          <kbd key={`${entry.id}-${i}`}>{token}</kbd>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
        <div className="modal-card__actions">
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}