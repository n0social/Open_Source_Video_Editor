import type { ReactNode } from "react";

/** Read-only inspector controls for unreleased Edit-tab fields (B-1.13-06/08). */

export function StubPlannedHint({
  buildId,
  children,
}: {
  buildId: string;
  children: ReactNode;
}) {
  return (
    <p className="muted small inspector-section__hint" title={`Planned ${buildId}`}>
      {children}
    </p>
  );
}

export function StubSlider({
  label,
  value,
  sliderValue,
  min = 0,
  max = 100,
  plannedBuildId,
}: {
  label: string;
  value: string;
  sliderValue: number;
  min?: number;
  max?: number;
  plannedBuildId?: string;
}) {
  return (
    <label
      className="stub-control stub-control--readonly"
      title={plannedBuildId ? `Planned ${plannedBuildId} — not editable yet` : undefined}
    >
      <span className="stub-control__label">{label}</span>
      <input
        type="range"
        className="stub-control__slider"
        disabled
        readOnly
        min={min}
        max={max}
        value={sliderValue}
        aria-readonly="true"
        onChange={() => {}}
      />
      <span className="stub-control__value">{value}</span>
    </label>
  );
}

export function StubField({
  label,
  value,
  plannedBuildId,
}: {
  label: string;
  value: string;
  plannedBuildId?: string;
}) {
  return (
    <label
      className="stub-control stub-control--field stub-control--readonly"
      title={plannedBuildId ? `Planned ${plannedBuildId} — not editable yet` : undefined}
    >
      <span className="stub-control__label">{label}</span>
      <input
        type="text"
        className="stub-control__input"
        disabled
        readOnly
        value={value}
        aria-readonly="true"
        onChange={() => {}}
      />
    </label>
  );
}

export function StubSelect({
  label,
  value,
  plannedBuildId,
  hint,
}: {
  label: string;
  value: string;
  plannedBuildId?: string;
  hint?: string;
}) {
  return (
    <label
      className="stub-control stub-control--readonly"
      title={plannedBuildId ? `Planned ${plannedBuildId} — not editable yet` : undefined}
    >
      <span className="stub-control__label">{label}</span>
      <select className="stub-control__select" disabled value={value} aria-readonly="true">
        <option value={value}>{value}</option>
      </select>
      {hint ? <span className="stub-control__aux muted small">{hint}</span> : null}
    </label>
  );
}