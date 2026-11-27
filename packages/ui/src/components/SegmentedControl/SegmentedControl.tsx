import { useRef } from 'react';
import type { KeyboardEvent } from 'react';
import { cx } from '../../utils/cx';
import { useControllableState } from '../../utils/hooks';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import styles from './SegmentedControl.module.css';

export interface SegmentOption<V extends string = string> {
  value: V;
  label: string;
  icon?: IconName;
  /** Show only the icon; `label` becomes the accessible name. */
  iconOnly?: boolean;
  disabled?: boolean;
}

/** iX toggle button variants. */
export type SegmentedControlVariant =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'subtle-primary'
  | 'subtle-secondary'
  | 'subtle-tertiary';

export interface SegmentedControlProps<V extends string = string> {
  options: ReadonlyArray<SegmentOption<V>>;
  value?: V;
  defaultValue?: V;
  onChange?: (value: V) => void;
  /** Accessible name of the group, e.g. "Time range". */
  'aria-label': string;
  /** md is the iX toggle button (32 px); sm (24 px) is an extra size for dense bars. */
  size?: 'sm' | 'md';
  /** Toggle button variant. Default secondary, as iX uses for a set of choices in a button group. */
  variant?: SegmentedControlVariant;
  className?: string;
}

/**
 * A row of mutually exclusive iX toggle buttons in an iX button group (time ranges, view modes).
 * The chosen one shows the pressed look. It is a radio group: Tab reaches the chosen button and the
 * arrow keys move the choice.
 */
export function SegmentedControl<V extends string = string>({
  options,
  value,
  defaultValue,
  onChange,
  size = 'md',
  variant = 'secondary',
  className,
  ...rest
}: SegmentedControlProps<V>) {
  const [current, setCurrent] = useControllableState<V>(value, defaultValue ?? options[0]!.value, onChange);
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  // If the value matches no enabled option, the first enabled one takes the tab stop.
  const tabStop = options.some((o) => o.value === current && !o.disabled)
    ? current
    : options.find((o) => !o.disabled)?.value;

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? -1
          : 0;
    if (!step) return;
    event.preventDefault();
    for (let i = 1; i <= options.length; i++) {
      const next = (index + step * i + options.length) % options.length;
      const option = options[next]!;
      if (!option.disabled) {
        setCurrent(option.value);
        refs.current[next]?.focus();
        return;
      }
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={rest['aria-label']}
      className={cx(styles.group, styles[size], styles[variant], className)}
    >
      {options.map((option, index) => {
        const selected = option.value === current;
        return (
          <button
            key={option.value}
            ref={(node) => {
              refs.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={option.iconOnly ? option.label : undefined}
            title={option.iconOnly ? option.label : undefined}
            tabIndex={option.value === tabStop ? 0 : -1}
            disabled={option.disabled}
            className={cx(styles.button, selected && styles.pressed, option.iconOnly && styles.iconOnly)}
            onClick={() => setCurrent(option.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {option.icon && (
              <Icon
                name={option.icon}
                size={size === 'sm' ? 'sm' : option.iconOnly ? 'md' : 'lg'}
                className={cx(styles.icon, !option.iconOnly && styles.iconWithText)}
              />
            )}
            {!option.iconOnly && <span className={styles.content}>{option.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
