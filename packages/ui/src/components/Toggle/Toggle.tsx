import { useId } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { useControllableState } from '../../utils/hooks';
import styles from './Toggle.module.css';

export interface ToggleProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange' | 'value'> {
  /** What the toggle controls. */
  label: ReactNode;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  /** Texts next to the switch for each state (default On/Off). */
  textOn?: string;
  textOff?: string;
  /** Text for the mixed state (default Mixed). */
  textIndeterminate?: string;
  hideStateText?: boolean;
  /** Neither on nor off, e.g. when it summarizes settings that differ. The thumb sits in the middle. */
  indeterminate?: boolean;
  /** A line of supporting text under the label. */
  description?: ReactNode;
}

/**
 * Switches one setting on or off with immediate effect (iX toggle: a 48 x 24 px switch with the
 * state text to its right). The label and description sit at the start of the row.
 */
export function Toggle({
  label,
  checked,
  defaultChecked = false,
  onChange,
  textOn = 'On',
  textOff = 'Off',
  textIndeterminate = 'Mixed',
  hideStateText,
  indeterminate = false,
  description,
  disabled,
  className,
  id,
  onClick,
  ...rest
}: ToggleProps) {
  const [on, setOn] = useControllableState(checked, defaultChecked, onChange);
  const autoId = useId();
  const buttonId = id ?? autoId;
  const labelId = `${buttonId}-label`;
  const descriptionId = `${buttonId}-description`;
  const texts = indeterminate ? [textOff, textOn, textIndeterminate] : [textOff, textOn];
  const stateText = indeterminate ? textIndeterminate : on ? textOn : textOff;
  return (
    <div className={cx(styles.toggle, disabled && styles.disabled, className)}>
      <div className={styles.text}>
        <label id={labelId} htmlFor={buttonId} className={styles.label}>
          {label}
        </label>
        {description && (
          <span id={descriptionId} className={styles.description}>
            {description}
          </span>
        )}
      </div>
      <button
        id={buttonId}
        type="button"
        // A switch can only be on or off in ARIA; the mixed state is announced as a mixed checkbox.
        role={indeterminate ? 'checkbox' : 'switch'}
        aria-checked={indeterminate ? 'mixed' : on}
        aria-labelledby={labelId}
        aria-describedby={description ? descriptionId : undefined}
        disabled={disabled}
        className={cx(styles.switch, on && !indeterminate && styles.checked, indeterminate && styles.indeterminate)}
        {...rest}
        onClick={(event) => {
          // The consumer's handler runs first and can cancel the change with preventDefault().
          onClick?.(event);
          if (!event.defaultPrevented) setOn(indeterminate ? true : !on);
        }}
      >
        <span className={styles.slider} aria-hidden="true" />
        {!hideStateText && (
          // Every state text is laid out in the same cell, so the switch doesn't move when it changes.
          <span className={styles.stateText} aria-hidden="true">
            {texts.map((t, i) => (
              <span key={i} className={t === stateText ? undefined : styles.ghost}>
                {t}
              </span>
            ))}
          </span>
        )}
      </button>
    </div>
  );
}
