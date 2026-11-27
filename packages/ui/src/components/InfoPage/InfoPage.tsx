import type { CSSProperties, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import styles from './InfoPage.module.css';

export interface InfoPageProps {
  /** iX `titleText`: short and concise, an h1. */
  titleText: ReactNode;
  /** iX `description`: the cause and how to resolve it, in secondary text. */
  description?: ReactNode;
  /** iX `icon`: the 64px icon above the title (default warning). */
  icon?: IconName;
  /** iX `iconColor`: a token name or any CSS color (default `--si-sys-color-background-warning`). */
  iconColor?: string;
  /** iX `image` slot: an illustration or custom icon that replaces the icon. */
  image?: ReactNode;
  /** iX `actions` slot: buttons that lead to a solution, centered under the text. */
  actions?: ReactNode;
  /** Heading level of the title (iX uses h1). Use 2 when the page already has an h1. */
  headingLevel?: 1 | 2 | 3;
  className?: string;
  style?: CSSProperties;
}

/**
 * A full page that explains a state or an error and points to a solution (iX ix-info-page):
 * a 64px icon or image, an h1 title, a secondary description and centered actions, in a column
 * of at most 784px, centered in the available space.
 */
export function InfoPage({
  titleText,
  description,
  icon = 'warning',
  iconColor = '--si-sys-color-background-warning',
  image,
  actions,
  headingLevel = 1,
  className,
  style,
}: InfoPageProps) {
  const color = iconColor.startsWith('--') ? `var(${iconColor})` : iconColor;
  const Heading = `h${headingLevel}` as 'h1' | 'h2' | 'h3';
  const hasActions = actions != null && actions !== false;
  return (
    <div className={cx(styles.infoPage, hasActions && styles.hasActions, className)} style={style}>
      <div className={styles.content}>
        <div className={styles.image}>
          {image ?? <Icon name={icon} size="xxl" className={styles.icon} style={{ color }} />}
        </div>
        <div className={styles.message}>
          <Heading className={cx(styles.title, 'typography-h1')}>{titleText}</Heading>
          {description != null && description !== false && (
            <p className={cx(styles.description, 'typography-body')}>{description}</p>
          )}
        </div>
        {hasActions && <div className={styles.actions}>{actions}</div>}
      </div>
    </div>
  );
}
