import type { ButtonHTMLAttributes, CSSProperties, Ref } from 'react';
import { cx } from '../../utils/cx';
import buttonStyles from '../Button/Button.module.css';
import type { ButtonVariant } from '../Button/Button';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import { Spinner } from '../Spinner/Spinner';
import { Tooltip } from '../Tooltip/Tooltip';
import styles from './IconButton.module.css';

/** iX icon sizes: '12' (16px button), '16' (24px), '20' (32px, default), '24' (32px, large glyph). */
export type IconButtonIconSize = '12' | '16' | '20' | '24';

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: IconName;
  /** Accessible name, also shown as the tooltip. Required: an icon alone has no name. */
  label: string;
  /** Any iX button variant. `subtle` is kept as an alias of `subtle-tertiary`. */
  variant?: ButtonVariant | 'subtle';
  /** iX sizes, or the older names: sm = '16', md = '20', lg = '24'. */
  size?: IconButtonIconSize | 'sm' | 'md' | 'lg';
  /** Round instead of square. */
  oval?: boolean;
  /** For toggles: shows the pressed state and sets aria-pressed (iX icon toggle button). */
  pressed?: boolean;
  loading?: boolean;
  /** Icon color, as a token name (`--si-sys-color-text-secondary`) or any CSS color. */
  iconColor?: string;
  /** Small corner triangle that says the button opens a menu. */
  dropdownIndicator?: boolean;
  /** Hide the tooltip (e.g. when a visible label sits next to the button). */
  noTooltip?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

const SIZE_ALIAS: Record<NonNullable<IconButtonProps['size']>, IconButtonIconSize> = {
  '12': '12',
  '16': '16',
  '20': '20',
  '24': '24',
  sm: '16',
  md: '20',
  lg: '24',
};

const ICON_SIZE = { '12': 'xs', '16': 'sm', '20': 'md', '24': 'lg' } as const;
/** iX: spinner xxs for 12, xs for 16, sm otherwise (our names: xxs, sm, md). */
const SPINNER_SIZE = { '12': 'xxs', '16': 'sm', '20': 'md', '24': 'md' } as const;

/** A square or round button with only an icon. Always named and tooltipped. */
export function IconButton({
  icon,
  label,
  // iX default: subtle-primary (a background-2 fill). Pass `variant` for the other looks.
  variant = 'subtle-primary',
  size = '20',
  oval,
  pressed,
  loading,
  iconColor,
  dropdownIndicator,
  noTooltip,
  type = 'button',
  className,
  style,
  disabled,
  ref,
  ...rest
}: IconButtonProps) {
  const iconSize = SIZE_ALIAS[size];
  const buttonVariant: ButtonVariant = variant === 'subtle' ? 'subtle-tertiary' : variant;
  const color = iconColor ? (iconColor.startsWith('--') ? `var(${iconColor})` : iconColor) : undefined;
  const button = (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      aria-pressed={pressed}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      className={cx(
        buttonStyles.button,
        buttonStyles[buttonVariant],
        styles.iconButton,
        styles[`size${iconSize}`],
        oval && styles.oval,
        pressed && buttonStyles.selected,
        className,
      )}
      style={color ? ({ ...style, '--ix-icon-button--color': color } as CSSProperties) : style}
      {...rest}
    >
      {loading ? (
        <Spinner size={SPINNER_SIZE[iconSize]} hideTrack className={styles.spinner} />
      ) : (
        <Icon name={icon} size={ICON_SIZE[iconSize]} className={styles.icon} />
      )}
      {dropdownIndicator && <span className={styles.dropdownIndicator} aria-hidden="true" />}
    </button>
  );
  return noTooltip ? button : <Tooltip content={label}>{button}</Tooltip>;
}
