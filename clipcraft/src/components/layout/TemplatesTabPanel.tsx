const TEMPLATE_SAMPLES = [
  { id: "tpl-social", name: "Social vertical", tag: "9:16" },
  { id: "tpl-promo", name: "Promo sting", tag: "16:9" },
  { id: "tpl-podcast", name: "Podcast bumper", tag: "Audio" },
  { id: "tpl-doc", name: "Documentary opener", tag: "16:9" },
];

export function TemplatesTabPanel() {
  return (
    <div className="templates-tab">
      <header className="templates-tab__header">
        <p className="ui-stub-badge">Coming soon</p>
        <h2 className="templates-tab__title">Starter templates</h2>
        <p className="muted small templates-tab__lede">
          Curated project starters (titles, lower thirds, timing) land after{" "}
          <strong>V1.2</strong> once <code className="templates-tab__code">.oseproj</code> save and
          multi-track editing ship. Browse-only samples below are decorative.
        </p>
      </header>
      <p className="media-bin__samples-label muted small">Preview only</p>
      <div className="media-bin__grid" role="list">
        {TEMPLATE_SAMPLES.map((item) => (
          <div
            key={item.id}
            className="media-card media-card--placeholder media-card--template"
            role="listitem"
            aria-disabled="true"
            title={`${item.name} — preview only, cannot import`}
          >
            <div className="media-card__thumb media-card__thumb--template">
              <span className="templates-tab__tag">{item.tag}</span>
            </div>
            <span className="media-card__label">{item.name}</span>
            <span className="templates-tab__preview-flag muted small">Preview only</span>
          </div>
        ))}
      </div>
      <p className="muted small templates-tab__footnote">
        Import and “New from template” actions stay disabled until Agent-Templates enables content
        post–V1.2-03…07.
      </p>
    </div>
  );
}