import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Badge } from '../Badge/Badge';
import { Icon, statusIcon } from '../Icon/Icon';
import styles from './StatusLabel.module.css';

export type Status = 'success' | 'information' | 'caution' | 'warning' | 'danger' | 'critical' | 'neutral';

export interface StatusLabelProps extends HTMLAttributes<HTMLSpanElement> {
  status: Status;
  /** The status in words. Color is never the only signal: the icon shape differs per status too. */
  children: ReactNode;
  /** Filled icons carry more weight: the iX status glyph on its contrast plate (iX status-icon badge). */
  filled?: boolean;
  size?: 'sm' | 'md';
}

/** A status icon (the fixed iX status icons) followed by its label. */
export function StatusLabel({ status, children, filled, size = 'md', className, ...rest }: StatusLabelProps) {
  return (
    <span className={cx(styles.label, styles[size], className)} {...rest}>
      {status === 'neutral' ? (
        <span className={styles.neutralDot} aria-hidden="true" />
      ) : filled ? (
        <Badge type="status-icon" variant={status} className={styles.statusBadge} aria-hidden="true" />
      ) : (
        <Icon name={statusIcon[status]} size="sm" tone={status} />
      )}
      <span className={styles.text}>{children}</span>
    </span>
  );
}
