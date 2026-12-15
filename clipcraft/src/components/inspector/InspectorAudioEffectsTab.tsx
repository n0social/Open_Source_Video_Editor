import type { A1AudioEffectStub } from "../../clip-schema";
import { InspectorAudioEffectsStack } from "./InspectorAudioEffectsStack";

type Props = {
  label: string;
  effects: A1AudioEffectStub[] | undefined;
  canEdit: boolean;
  onChange: (effects: A1AudioEffectStub[] | undefined) => void;
};

export function InspectorAudioEffectsTab({ label, effects, canEdit, onChange }: Props) {
  return (
    <div className="inspector-stub-panel">
      <p className="inspector-chrome__meta">
        <strong>{label}</strong>
      </p>
      <p className="muted small inspector-chrome__hint">
        Audio effects run after Edit-tab gain and mute on export. Pack 0 preview is export-only.
      </p>
      <InspectorAudioEffectsStack effects={effects} disabled={!canEdit} onChange={onChange} />
    </div>
  );
}