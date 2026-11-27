import { useState } from 'react';
import type { CSSProperties, KeyboardEvent } from 'react';
import { cx } from '../utils/cx';
import styles from './charts.module.css';

/**
 * Index-based hover and keyboard state shared by the line and bar charts: the pointer or the
 * arrow keys pick a category; focus shows the latest one.
 */
export function useCategoryFocus(count: number) {
  const [index, setIndex] = useState<number | null>(null);
  const clamp = (i: number) => Math.max(0, Math.min(count - 1, i));
  return {
    index: index !== null && index < count ? index : null,
    setIndex,
    containerProps: {
      tabIndex: 0,
      onFocus: (event: { currentTarget: HTMLElement }) => {
        if (event.currentTarget.matches(':focus-visible')) setIndex((i) => i ?? count - 1);
      },
      onBlur: () => setIndex(null),
      onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
        const current = index ?? count - 1;
        let next: number | null = null;
        if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = clamp(current + 1);
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = clamp(current - 1);
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = count - 1;
        else if (event.key === 'Escape') setIndex(null);
        if (next !== null) {
          event.preventDefault();
          setIndex(next);
        }
      },
    },
  };
}

export interface TooltipRow {
  label: string;
  value: string;
  color: string;
  shape?: 'line' | 'dashed' | 'rect';
}

interface ChartTooltipProps {
  title: string;
  rows: TooltipRow[];
  /** Anchor x within the chart, px. */
  x: number;
  /** Top of the tooltip, px. */
  y: number;
  containerWidth: number;
}

/** The hover/focus readout: one tooltip listing every series at the hovered position. */
export function ChartTooltip({ title, rows, x, y, containerWidth }: ChartTooltipProps) {
  const flip = x > containerWidth / 2;
  return (
    <div
      className={styles.tooltip}
      style={{
        top: y,
        left: flip ? undefined : x + 12,
        right: flip ? containerWidth - x + 12 : undefined,
      }}
    >
      <div className={styles.tooltipTitle}>{title}</div>
      {rows.map((row) => (
        <div key={row.label} className={styles.tooltipRow}>
          <span
            aria-hidden="true"
            className={cx(styles.key, row.shape === 'rect' ? styles['key-rect'] : row.shape === 'dashed' ? styles['key-dashed'] : styles['key-line'])}
            style={{ '--_c': row.color } as CSSProperties}
          />
          <span className={styles.tooltipValue}>{row.value}</span>
          <span className={styles.tooltipLabel}>{row.label}</span>
        </div>
      ))}
    </div>
  );
}

/** The same readout as one sentence, for the live region screen readers hear. */
export function tooltipText(title: string, rows: TooltipRow[]): string {
  return `${title}: ${rows.map((r) => `${r.label} ${r.value}`).join(', ')}`;
}
