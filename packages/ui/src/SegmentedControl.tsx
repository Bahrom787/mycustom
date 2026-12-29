import { useRef, type KeyboardEvent } from 'react';

import { cx } from './cx';

export interface SegmentedOption<Value extends string> {
  value: Value;
  label: string;
}

export interface SegmentedControlProps<Value extends string> {
  options: readonly SegmentedOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  /** Id of the element that names this control. */
  labelledBy: string;
  /** Id of the element that describes this control. */
  describedBy?: string | undefined;
  className?: string | undefined;
}

/**
 * A single choice from a short list, with radio-group semantics: Tab reaches
 * the selected option, arrow keys move the selection, Home and End jump to
 * the ends.
 */
export function SegmentedControl<Value extends string>({
  options,
  value,
  onChange,
  labelledBy,
  describedBy,
  className,
}: SegmentedControlProps<Value>) {
  const group = useRef<HTMLDivElement>(null);

  function select(index: number) {
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    group.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[index]?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const current = options.findIndex((option) => option.value === value);
    const last = options.length - 1;
    let next: number;
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        next = current >= last ? 0 : current + 1;
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        next = current <= 0 ? last : current - 1;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = last;
        break;
      default:
        return;
    }
    event.preventDefault();
    select(next);
  }

  return (
    // The group handles arrow keys for the radios inside it; it is not a tab stop itself.
    // eslint-disable-next-line jsx-a11y/interactive-supports-focus
    <div
      ref={group}
      role="radiogroup"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      className={cx('ae-segmented', className)}
      onKeyDown={onKeyDown}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            className="ae-segmented__option"
            onClick={() => {
              onChange(option.value);
            }}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
