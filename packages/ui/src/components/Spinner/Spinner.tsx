import { cx } from '../../utils/cx';
import styles from './Spinner.module.css';

/**
 * Sizes follow the iX spinner steps: xxs 12px (iX xxs), sm 16px (iX xs), md 20px (iX sm),
 * lg 32px (iX md), xxl 96px (iX xxl).
 */
export type SpinnerSize = 'xxs' | 'sm' | 'md' | 'lg' | 'xxl';

export interface SpinnerProps {
  size?: SpinnerSize;
  /** `secondary` (default) draws a neutral arc; `primary` an accent arc. */
  variant?: 'secondary' | 'primary';
  /** Hide the faint full circle behind the arc (as inside buttons). */
  hideTrack?: boolean;
  /** Read out to screen readers. Leave empty when a parent already announces the busy state. */
  label?: string;
  className?: string;
}

/**
 * An indeterminate progress spinner (iX anatomy: a faint track and a growing, rotating arc).
 * Inside a button the arc takes the button's text color.
 */
export function Spinner({ size = 'md', variant = 'secondary', hideTrack, label, className }: SpinnerProps) {
  return (
    <span
      className={cx(styles.spinner, styles[size], variant === 'primary' && styles.primary, hideTrack && styles.hideTrack, className)}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}
