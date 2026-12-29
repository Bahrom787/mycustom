import { useId, type ReactNode } from 'react';

export interface SettingRowIds {
  labelId: string;
  /** Present only when the row has a hint. */
  hintId: string | undefined;
}

export interface SettingRowProps {
  label: string;
  hint?: string;
  /** Receives the ids to wire into the control's `aria-labelledby` / `aria-describedby`. */
  children: (ids: SettingRowIds) => ReactNode;
}

/** One setting: its name, an optional explanation, and the control that changes it. */
export function SettingRow({ label, hint, children }: SettingRowProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const hintId = hint === undefined ? undefined : `${id}-hint`;

  return (
    <div className="ae-setting">
      <div className="ae-setting__text">
        <span id={labelId} className="ae-text-body-strong">
          {label}
        </span>
        {hint !== undefined && (
          <span id={hintId} className="ae-text-caption ae-text-secondary">
            {hint}
          </span>
        )}
      </div>
      <div className="ae-setting__control">{children({ labelId, hintId })}</div>
    </div>
  );
}
