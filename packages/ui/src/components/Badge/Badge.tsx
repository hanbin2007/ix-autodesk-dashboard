import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import styles from './Badge.module.css';

export type StatusVariant =
  | 'accent'
  | 'critical'
  | 'danger'
  | 'warning'
  | 'caution'
  | 'success'
  | 'information'
  | 'neutral';

/** Badge colors: the status variants, plus iX `error` (its own glyph for `status-icon`; danger colors elsewhere). */
export type BadgeVariant = StatusVariant | 'error';

export type BadgeType = 'label' | 'counter' | 'dot' | 'status-icon';

export interface BadgeProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /**
   * label: read-only status or category text (the iX pill look) · counter: a count ·
   * dot: a small "something new" marker · status-icon: the iX status glyph on its plate.
   */
  type?: BadgeType;
  variant?: BadgeVariant;
  /** filled (default), subtle (tinted, for dense tables; not in iX) or outline (lowest emphasis). */
  appearance?: 'filled' | 'subtle' | 'outline';
  /** iX `outline`: same as `appearance="outline"`. */
  outline?: boolean;
  /** iX `border`: a ring in the page color around a filled badge, for badges on top of other content. */
  border?: boolean;
  /** iX `enable-animation`: a pulse that draws attention. Off when the user prefers reduced motion. */
  pulse?: boolean;
  /** Leading icon (label badges). */
  icon?: IconName;
  /** Text or number. Counters above `max` show "max+". */
  children?: ReactNode;
  max?: number;
}

const statusGlyph = {
  danger: { filled: 'alarm-filled', outline: 'alarm', plate: 'circle-filled' },
  error: { filled: 'error-filled', outline: 'error', plate: 'circle-filled' },
  critical: { filled: 'warning-octagon-filled', outline: 'warning-octagon', plate: 'octagon-filled' },
  warning: { filled: 'warning-filled', outline: 'warning', plate: 'triangle-filled' },
  caution: { filled: 'warning-rhomb-filled', outline: 'warning-rhomb', plate: 'rhomb-filled' },
  information: { filled: 'info-filled', outline: 'info', plate: 'square-filled' },
  success: { filled: 'success-filled', outline: 'success', plate: 'circle-filled' },
} as const satisfies Record<string, { filled: IconName; outline: IconName; plate: IconName }>;

type GlyphVariant = keyof typeof statusGlyph;

/**
 * Marks status, counts or short labels (iX badge; label badges take the iX pill look).
 * Pair status colors with words or the status icon; never rely on color alone.
 * A standalone `dot` or `status-icon` needs an accessible name: pass `aria-label`.
 */
export function Badge({
  // iX defaults: an accent counter.
  type = 'counter',
  variant = 'accent',
  appearance = 'filled',
  outline,
  border,
  pulse,
  icon,
  children,
  max = 99,
  className,
  ...rest
}: BadgeProps) {
  const look = outline ? 'outline' : appearance;
  // `error` is a status-icon glyph; other types show it in danger colors (as iX does).
  const color = variant === 'error' ? 'danger' : variant;
  const common = cx(
    styles.badge,
    styles[`type-${type}`],
    styles[color],
    styles[look],
    border && look === 'filled' && type !== 'status-icon' && styles.border,
    pulse && styles.pulse,
    className,
  );

  if (type === 'dot') {
    return <span role={rest['aria-label'] ? 'img' : undefined} className={common} {...rest} />;
  }

  if (type === 'status-icon') {
    const glyph: GlyphVariant = variant in statusGlyph ? (variant as GlyphVariant) : 'information';
    const icons = statusGlyph[glyph];
    return (
      <span role={rest['aria-label'] ? 'img' : undefined} className={cx(common, styles[`glyph-${glyph}`])} {...rest}>
        {look === 'outline' ? (
          <Icon name={icons.outline} size="md" className={styles.statusIcon} />
        ) : (
          <span className={styles.statusStack}>
            <Icon name={icons.plate} size="md" className={cx(styles.statusIcon, styles.plate)} />
            <Icon name={icons.filled} size="md" className={cx(styles.statusIcon, styles.glyph)} />
          </span>
        )}
      </span>
    );
  }

  const content =
    type === 'counter' && typeof children === 'number'
      ? children > max
        ? `${max}+`
        : String(Math.trunc(children))
      : children;
  return (
    <span className={common} {...rest}>
      {icon && type === 'label' && <Icon name={icon} size="sm" className={styles.icon} />}
      <span className={styles.text}>{content}</span>
    </span>
  );
}
