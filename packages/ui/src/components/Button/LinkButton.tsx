import type { AnchorHTMLAttributes, ReactNode, Ref } from 'react';
import { UILink, isExternalHref } from '../../provider/LinkContext';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import styles from './LinkButton.module.css';

/** iX link types and their icons. */
const linkIcons = {
  internal: 'chevron-right-small',
  external: 'open-external',
  file: 'document',
  action: 'arrow-right',
} as const satisfies Record<string, IconName>;

export type LinkButtonIcon = keyof typeof linkIcons | 'none';

export interface LinkButtonProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'children'> {
  href: string;
  /** Says where the link goes: internal page, external site, a file or an action. */
  icon?: LinkButtonIcon;
  iconPosition?: 'start' | 'end';
  disabled?: boolean;
  children: ReactNode;
  ref?: Ref<HTMLAnchorElement>;
}

/** A link styled as iX's link button: accent text, underlined, with an optional type icon. */
export function LinkButton({
  href,
  icon = 'none',
  iconPosition = 'start',
  disabled,
  className,
  children,
  target,
  rel,
  ref,
  ...rest
}: LinkButtonProps) {
  const glyph = icon !== 'none' && <Icon name={linkIcons[icon]} size="sm" className={styles.icon} />;
  const content = (
    <>
      {iconPosition === 'start' && glyph}
      <span className={styles.link}>{children}</span>
      {iconPosition === 'end' && glyph}
    </>
  );
  const classes = cx(styles.linkButton, disabled && styles.disabled, className);

  if (disabled) {
    return (
      <a ref={ref} role="link" aria-disabled="true" className={classes} {...rest}>
        {content}
      </a>
    );
  }
  const external = isExternalHref(href);
  if (external || target) {
    return (
      <a
        ref={ref}
        href={href}
        target={target ?? '_blank'}
        rel={rel ?? (target === '_self' ? undefined : 'noreferrer')}
        className={classes}
        {...rest}
      >
        {content}
      </a>
    );
  }
  return (
    <UILink href={href} className={classes} rel={rel} {...rest}>
      {content}
    </UILink>
  );
}
