import type { ButtonHTMLAttributes, MouseEventHandler, ReactNode, Ref } from 'react';
import { UILink, isExternalHref } from '../../provider/LinkContext';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import { Spinner } from '../Spinner/Spinner';
import styles from './Button.module.css';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'subtle-primary'
  | 'subtle-secondary'
  | 'subtle-tertiary'
  | 'danger-primary'
  | 'danger-secondary'
  | 'danger-tertiary';

export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** One `primary` per visual unit; everything else `secondary` or `tertiary`. `danger-*` only for destructive actions. */
  variant?: ButtonVariant;
  /** md is the iX button (32px, 24px in compact density). sm 24px and lg 40px are additions. */
  size?: ButtonSize;
  /** Icon before the label (preferred). */
  icon?: IconName;
  /** Icon after the label, only where left reads wrong ("Next →"). Never both. */
  iconRight?: IconName;
  /** Shows a spinner and blocks input (the button takes its disabled look, as in iX). */
  loading?: boolean;
  /** For toggle buttons: shows the pressed look and sets aria-pressed. */
  pressed?: boolean;
  /** Content alignment: centered (default) or at the start (as in dropdown buttons). */
  alignment?: 'center' | 'start';
  fullWidth?: boolean;
  /** Renders the button as a link. Internal links go through the app's router link. */
  href?: string;
  children?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

/** Starts an action. Label: a short verb phrase, one line, never truncated. */
export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  loading = false,
  pressed,
  alignment = 'center',
  fullWidth,
  href,
  type = 'button',
  disabled,
  className,
  children,
  ref,
  ...rest
}: ButtonProps) {
  const iconOnly = children == null || children === false || children === '';
  const classes = cx(
    styles.button,
    styles[variant],
    size !== 'md' && styles[size],
    pressed && styles.selected,
    fullWidth && styles.fullWidth,
    iconOnly && styles.iconOnly,
    alignment === 'start' && styles.alignStart,
    className,
  );
  const iconSize = size === 'sm' ? 'sm' : 'md';
  const content = (
    <>
      {loading ? (
        <Spinner size={size === 'sm' ? 'sm' : 'md'} hideTrack className={styles.spinner} />
      ) : icon ? (
        <Icon name={icon} size={iconSize} className={styles.icon} />
      ) : null}
      {!iconOnly && <span className={cx(styles.content, alignment === 'start' && styles.contentStart)}>{children}</span>}
      {iconRight && <Icon name={iconRight} size={iconSize} className={styles.iconRight} />}
    </>
  );

  // A loading or disabled link is a disabled button: it must not navigate.
  if (href && !disabled && !loading) {
    const linkProps = {
      className: classes,
      href,
      'aria-busy': loading || undefined,
      title: rest.title,
      'aria-label': rest['aria-label'],
      onClick: rest.onClick as unknown as MouseEventHandler<HTMLAnchorElement> | undefined,
    };
    return isExternalHref(href) ? (
      <a {...linkProps} target="_blank" rel="noreferrer">
        {content}
      </a>
    ) : (
      <UILink {...linkProps}>{content}</UILink>
    );
  }

  return (
    <button
      ref={ref}
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-pressed={pressed}
      {...rest}
    >
      {content}
    </button>
  );
}
