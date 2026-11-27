import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import styles from './EmptyState.module.css';

export interface EmptyStateProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** What is empty: "No devices yet". */
  title: ReactNode;
  /** Why, or what happens next. */
  description?: ReactNode;
  icon?: IconName;
  /** The next step, usually one Button ("Add device"). */
  action?: ReactNode;
  /**
   * iX layouts. large: centered column (h3 title). compact: one centered row. compactBreak: icon
   * left, text and action stacked right of it.
   */
  layout?: 'large' | 'compact' | 'compactBreak';
}

/** Tells users there is nothing to show yet and what to do about it (iX empty state). */
export function EmptyState({ title, description, icon, action, layout = 'large', className, ...rest }: EmptyStateProps) {
  return (
    <div className={cx(styles.empty, styles[layout], className)} {...rest}>
      {icon && (
        <div className={styles.icon}>
          <Icon name={icon} size="xl" className={styles.glyph} />
        </div>
      )}
      <div className={styles.content}>
        <div className={styles.label}>
          <p className={cx(styles.header, layout === 'large' ? 'typography-h3' : 'typography-body')}>{title}</p>
          {description && <p className={cx(styles.description, 'typography-body')}>{description}</p>}
        </div>
        {action && <div className={styles.action}>{action}</div>}
      </div>
    </div>
  );
}
