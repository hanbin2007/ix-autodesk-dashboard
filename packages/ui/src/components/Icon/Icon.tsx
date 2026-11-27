import type { SVGProps } from 'react';
import { iconData } from '../../icons/icon-data';
import type { IconName } from '../../icons/icon-data';
import { cx } from '../../utils/cx';
import styles from './Icon.module.css';

export type { IconName };
export type IconSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl';
export type IconTone =
  | 'inherit'
  | 'primary'
  | 'secondary'
  | 'disabled'
  | 'success'
  | 'information'
  | 'caution'
  | 'warning'
  | 'danger'
  | 'critical';

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name' | 'children' | 'dangerouslySetInnerHTML'> {
  name: IconName;
  /**
   * The iX icon sizes: xs 12px, sm 16px (dense rows), md 20px (default, in buttons and inputs),
   * lg 24px (standalone), xl 32px and xxl 48px (empty states).
   */
  size?: IconSize;
  /** Icons inherit the text color. Use a status tone only when the icon carries that status. */
  tone?: IconTone;
  /** Accessible name. Without it the icon is decorative and hidden from screen readers. */
  label?: string;
}

/**
 * An icon from the iX icon set, drawn in currentColor.
 * Add icons with `npm run icons` (see packages/ui/README.md).
 */
export function Icon({ name, size = 'md', tone = 'inherit', label, className, ...rest }: IconProps) {
  const icon = iconData[name];
  return (
    <svg
      viewBox={icon.viewBox}
      fill="currentColor"
      className={cx(styles.icon, styles[size], tone !== 'inherit' && styles[tone], className)}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      dangerouslySetInnerHTML={{ __html: icon.body }}
      {...rest}
    />
  );
}

/** The fixed status icons from the design system. Don't use them for anything else. */
export const statusIcon = {
  success: 'success',
  information: 'info',
  caution: 'warning-rhomb',
  warning: 'warning',
  danger: 'alarm',
  critical: 'warning-octagon',
  error: 'error',
} as const satisfies Record<string, IconName>;

export type StatusIconKey = keyof typeof statusIcon;
