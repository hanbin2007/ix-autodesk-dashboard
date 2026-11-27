import { Children } from 'react';
import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Badge } from '../Badge/Badge';
import type { StatusVariant } from '../Badge/Badge';
import type { IconName } from '../Icon/Icon';
import { Tooltip } from '../Tooltip/Tooltip';
import styles from './Pill.module.css';

/** The iX pill variants: the status colors, or `custom` with your own `background` and `pillColor`. */
export type PillVariant = StatusVariant | 'custom';

export interface PillProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children' | 'color'> {
  /** iX default: accent. */
  variant?: PillVariant;
  /** Lower emphasis: a variant-colored frame and icon on a light fill. */
  outline?: boolean;
  /** 16 px icon before the text. */
  icon?: IconName;
  /** Accessible name of the icon. Without it the icon is decorative (iX ariaLabelIcon). */
  ariaLabelIcon?: string;
  /** Fill (or frame, when `outline`) color for `variant="custom"`: a token like `--si-sys-color-background-2` or any CSS color. */
  background?: string;
  /** Text and icon color for `variant="custom"`: a token or any CSS color. */
  pillColor?: string;
  /** Puts the content at the start when the pill is wider than its content (iX alignLeft). */
  alignLeft?: boolean;
  /** Shows a tooltip: `true` repeats the pill's text, a string shows that text (iX tooltipText). */
  tooltipText?: boolean | string;
  children?: ReactNode;
}

function cssColor(value: string | undefined): string | undefined {
  if (!value) return undefined;
  return value.startsWith('--') ? `var(${value})` : value;
}

function textOf(children: ReactNode): string {
  return Children.toArray(children)
    .filter((part) => typeof part === 'string' || typeof part === 'number')
    .join('')
    .trim();
}

/**
 * A short read-only label for a status, count or category (iX pill): 20 px, round ends, body
 * text. The same look as `<Badge type="label">`, under the iX name.
 */
export function Pill({
  variant = 'accent',
  outline = false,
  icon,
  ariaLabelIcon,
  background,
  pillColor,
  alignLeft = false,
  tooltipText = false,
  children,
  className,
  style,
  ...rest
}: PillProps) {
  const custom = variant === 'custom';
  const empty = children === undefined || children === null || children === false || children === '';
  const iconOnly = Boolean(icon) && empty;
  const color = cssColor(pillColor);
  const fill = cssColor(background);
  const customStyle: CSSProperties | undefined = custom
    ? ({
        color,
        [outline ? 'borderColor' : 'backgroundColor']: fill,
        '--_pill-icon': color,
        '--ix-icon-button--color': color,
      } as CSSProperties)
    : undefined;
  const hasName = Boolean(rest['aria-label'] || rest['aria-labelledby']);

  const pill = (
    <Badge
      role={rest.role ?? (hasName ? 'group' : undefined)}
      {...rest}
      type="label"
      variant={custom ? 'neutral' : variant}
      outline={outline}
      icon={icon}
      className={cx(styles.pill, alignLeft && styles.alignLeft, iconOnly && styles.iconOnly, className)}
      style={customStyle ? { ...customStyle, ...style } : style}
    >
      {ariaLabelIcon && icon ? (
        <>
          <span className="ixa-visually-hidden">{ariaLabelIcon} </span>
          {children}
        </>
      ) : (
        children
      )}
    </Badge>
  );

  const tip = typeof tooltipText === 'string' && tooltipText.trim() ? tooltipText : tooltipText ? textOf(children) : '';
  if (!tip) return pill;
  return (
    <Tooltip content={tip}>
      <span className={styles.anchor}>{pill}</span>
    </Tooltip>
  );
}
