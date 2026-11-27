import { createContext, useContext } from 'react';
import type { HTMLAttributes, KeyboardEvent, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import styles from './Card.module.css';

/** iX card status variants, plus `outline` (kept alias for `variant="base"` with `outline`). */
export type CardVariant =
  | 'base'
  | 'outline'
  | 'accent'
  | 'critical'
  | 'danger'
  | 'warning'
  | 'caution'
  | 'success'
  | 'information'
  | 'neutral';

/** The chrome of the Card around a part (a CardAccordion follows its outline or filled look). */
const CardChromeContext = createContext<{ outline: boolean } | null>(null);

/** Whether the nearest Card has outline chrome; null outside a Card. */
export function useCardOutline(): boolean | null {
  return useContext(CardChromeContext)?.outline ?? null;
}

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /**
   * `base` has no status. Status variants add the iX 4px color strip along the top edge.
   * `outline` is an alias for `base` with `outline`.
   */
  variant?: CardVariant;
  /**
   * iX outline chrome: transparent surface with a border-3 frame. Default false: the filled
   * surface (background-1, no visible frame), which is what dashboards use.
   */
  outline?: boolean;
  selected?: boolean;
  /** Makes the whole card one target. Don't put other controls inside a clickable card. */
  onClick?: () => void;
  /** Stretch to the height of the grid row. */
  fill?: boolean;
  as?: 'div' | 'section' | 'article' | 'li';
}

const OUTLINE = { outline: true };
const FILLED = { outline: false };

/**
 * Groups a small chunk of related information (dashboards). Keep cards in a grid at equal size,
 * don't nest them, and don't use them to collect input. No shadow: cards are static layout.
 */
export function Card({
  variant = 'base',
  outline,
  selected,
  onClick,
  fill,
  as = 'div',
  className,
  children,
  ...rest
}: CardProps) {
  // All allowed tags take the same attributes; type them as a div.
  const Component = as as 'div';
  const clickable = Boolean(onClick);
  const isOutline = outline ?? variant === 'outline';
  const status = variant === 'outline' ? 'base' : variant;
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    rest.onKeyDown?.(event);
    if (!clickable || event.defaultPrevented) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onClick?.();
    }
  };
  return (
    <Component
      className={cx(
        styles.card,
        isOutline ? styles.outline : styles.filled,
        status !== 'base' && styles.status,
        styles[`card-${status}`],
        clickable && styles.clickable,
        selected && styles.selected,
        fill && styles.fill,
        className,
      )}
      {...rest}
      // After the spread, so a passed role or tabIndex can't break a clickable card.
      role={clickable ? 'button' : rest.role}
      tabIndex={clickable ? 0 : rest.tabIndex}
      aria-pressed={clickable && selected !== undefined ? selected : undefined}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      <CardChromeContext.Provider value={isOutline ? OUTLINE : FILLED}>{children}</CardChromeContext.Provider>
    </Component>
  );
}

export interface CardHeaderProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: IconName;
  /** Buttons, pills or menus aligned to the right (the iX `title-actions` slot). */
  actions?: ReactNode;
  /** Heading level for the title (default h3). */
  level?: 2 | 3 | 4;
  /** Title type style: h4 (default, iX card titles) or h5 (smaller cards). */
  titleSize?: 'h4' | 'h5';
}

/** The iX card title row: title (h4) with optional icon and subtitle, actions on the right. */
export function CardHeader({
  title,
  subtitle,
  icon,
  actions,
  level = 3,
  titleSize = 'h4',
  className,
  ...rest
}: CardHeaderProps) {
  const Heading = `h${level}` as const;
  return (
    <div className={cx(styles.header, className)} {...rest}>
      <div className={styles.titleRow}>
        {icon && <Icon name={icon} size="md" className={styles.headerIcon} />}
        <div className={styles.titles}>
          <Heading className={cx(styles.title, `typography-${titleSize}`)}>{title}</Heading>
          {subtitle && <p className={cx(styles.subtitle, 'typography-body-sm')}>{subtitle}</p>}
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
    </div>
  );
}

/** The iX card content area: padded, children stacked with the iX 8px gap. */
export function CardContent({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx(styles.content, className)} {...rest} />;
}

export function CardFooter({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx(styles.footer, className)} {...rest} />;
}
