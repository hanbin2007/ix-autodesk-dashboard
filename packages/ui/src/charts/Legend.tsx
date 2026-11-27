import type { CSSProperties } from 'react';
import { cx } from '../utils/cx';
import styles from './charts.module.css';

export interface LegendItem {
  label: string;
  color: string;
  /** Mirror the mark: a line for line charts, a rect for bars and areas. */
  shape?: 'line' | 'dashed' | 'rect';
}

/** Series names with a key that mirrors the mark. Text stays in text colors, never the series color. */
export function Legend({ items, className }: { items: LegendItem[]; className?: string }) {
  return (
    <ul className={cx(styles.legend, className)} aria-label="Legend">
      {items.map((item) => (
        <li key={item.label} className={styles.legendItem}>
          <span
            aria-hidden="true"
            className={cx(styles.key, styles[`key-${item.shape ?? 'rect'}`])}
            style={{ '--_c': item.color } as CSSProperties}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
