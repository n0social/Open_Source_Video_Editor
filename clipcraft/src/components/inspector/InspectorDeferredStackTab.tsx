import type { ReactNode } from "react";
import type { TimelineClip } from "../../types";

type StackKind = "effects" | "transitions";

const COPY: Record<
  StackKind,
  { title: string; shipNote: string; emptyTitle: string; emptyBody: string }
> = {
  effects: {
    title: "Effects",
    shipNote: "Effects stack ships V1.14+",
    emptyTitle: "No effects on this clip yet",
    emptyBody:
      "Filter stacks, reorder, and clip badges arrive with the V1.14 Effects tab. Values here will not export in earlier trains.",
  },
  transitions: {
    title: "Transitions",
    shipNote: "Clip transitions ship V1.14+",
    emptyTitle: "No transitions on this clip",
    emptyBody:
      "Crossfades beyond the timeline default and per-clip transition handles are planned for V1.14 alongside the Effects stack.",
  },
};

export function InspectorDeferredStackTab({
  kind,
  clip,
  canEditClip,
}: {
  kind: StackKind;
  clip: TimelineClip | null;
  canEditClip: boolean;
}) {
  const meta = COPY[kind];

  if (!clip) {
    return (
      <InspectorStubEmpty
        title="No timeline clip selected"
        body="Select a clip on the timeline to see where future stacks will live."
        footnote={meta.shipNote}
      />
    );
  }

  if (!canEditClip) {
    return (
      <InspectorStubEmpty
        title="Timeline clip only"
        body={
          <>
            Focus the <strong>program</strong> monitor and keep a timeline clip selected. Source-bin
            preview and trim edits use the <strong>Edit</strong> tab — {meta.title.toLowerCase()}{" "}
            editing stays on the timeline selection gate.
          </>
        }
        footnote={meta.shipNote}
      />
    );
  }

  return (
    <div className="inspector-stub-panel">
      <p className="inspector-chrome__meta">
        <strong>{clip.label}</strong>
      </p>
      <p className="ui-stub-badge ui-stub-badge--inline">{meta.shipNote}</p>
      <DeferredStackIllustration kind={kind} />
      <h3 className="inspector-section__heading">{meta.emptyTitle}</h3>
      <p className="muted small">{meta.emptyBody}</p>
      <ul className="inspector-stub-panel__list muted small">
        <li>UI chrome only — controls do not change export or preview today.</li>
        <li>Edits require program focus + selected timeline clip (same as trim gate).</li>
      </ul>
    </div>
  );
}

function DeferredStackIllustration({ kind }: { kind: StackKind }) {
  const label = kind === "effects" ? "FX" : "◁ ▷";
  return (
    <div className="inspector-stub-panel__illus" aria-hidden>
      <span>{label}</span>
    </div>
  );
}

function InspectorStubEmpty({
  title,
  body,
  footnote,
}: {
  title: string;
  body: ReactNode;
  footnote: string;
}) {
  return (
    <div className="inspector-stub-empty">
      <p className="ui-stub-badge">{footnote}</p>
      <h3 className="inspector-stub-empty__title">{title}</h3>
      <p className="muted small inspector-stub-empty__body">{body}</p>
    </div>
  );
}