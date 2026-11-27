import { formatNumber } from '../utils/format';
import { chartSeriesColors } from '../tokens/tokens';
import type { ValueFormatter } from './types';
import styles from './charts.module.css';

export interface BarListItem {
  id: string;
  label: string;
  value: number;
}

export interface BarListProps {
  items: BarListItem[];
  'aria-label': string;
  valueFormat?: ValueFormatter;
  /** Sort largest first (default). */
  sort?: boolean;
  /** One series, one color (slot 1). */
  color?: string;
  /** Show at most this many rows; the rest fold into "Other". */
  limit?: number;
}

/**
 * Ranked horizontal bars with the value at the tip: the clearest form for comparing amounts
 * across named categories (downtime by cause, energy by line).
 */
export function BarList({
  items,
  valueFormat = (v) => formatNumber(v),
  sort = true,
  color = chartSeriesColors[0],
  limit,
  ...rest
}: BarListProps) {
  let rows = sort ? [...items].sort((a, b) => b.value - a.value) : items;
  if (limit && rows.length > limit) {
    // The tail folds into one "Other" row, together with any item already called "Other".
    const isOther = (r: BarListItem) => r.label.toLowerCase() === 'other';
    const named = rows.filter((r) => !isOther(r));
    const head = named.slice(0, limit - 1);
    const other = rows.filter((r) => !head.includes(r)).reduce((sum, r) => sum + r.value, 0);
    rows = [...head, { id: '__other', label: 'Other', value: other }];
  }
  const max = Math.max(0, ...rows.map((r) => r.value)) || 1;
  return (
    <ul className={styles.barList} aria-label={rest['aria-label']}>
      {rows.map((row) => (
        <li key={row.id} className={styles.barListRow}>
          <span className={styles.barListLabel}>{row.label}</span>
          <span className={styles.barListValue}>{valueFormat(row.value)}</span>
          <span className={styles.barListTrack} aria-hidden="true">
            <span className={styles.barListFill} style={{ display: 'block', width: `${(row.value / max) * 100}%`, background: color }} />
          </span>
        </li>
      ))}
    </ul>
  );
}
