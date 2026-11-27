import { useState } from 'react';
import { formatNumber } from '../utils/format';
import { useElementSize } from '../utils/hooks';
import { chartSeriesColors } from '../tokens/tokens';
import { ChartTooltip } from './ChartTooltip';
import type { ValueFormatter } from './types';
import styles from './charts.module.css';

export interface HeatmapProps {
  rows: string[];
  columns: string[];
  /** values[row][column] */
  values: number[][];
  'aria-label': string;
  valueFormat?: ValueFormatter;
  /** Show every k-th column label. */
  columnLabelStep?: number;
  /** One hue; magnitude is its strength over the surface. */
  color?: string;
  /** Number of classes (3–5). */
  steps?: number;
}

/**
 * Magnitude over two dimensions (hour × weekday) in one hue, light to strong, with a scale
 * legend. Each cell has a hover/focus readout.
 */
export function Heatmap({
  rows,
  columns,
  values,
  valueFormat = (v) => formatNumber(v),
  columnLabelStep = 1,
  color = chartSeriesColors[0],
  steps = 5,
  ...rest
}: HeatmapProps) {
  const [ref, { width }] = useElementSize<HTMLDivElement>();
  const [active, setActive] = useState<{ r: number; c: number; x: number; y: number } | null>(null);
  const flat = values.flat();
  const min = Math.min(...flat);
  const max = Math.max(...flat);
  const classOf = (v: number) => (max === min ? steps - 1 : Math.min(steps - 1, Math.floor(((v - min) / (max - min)) * steps)));
  const opacity = (k: number) => 0.12 + (0.88 * k) / Math.max(1, steps - 1);
  const bounds = (k: number) => min + ((max - min) * k) / steps;

  return (
    <div>
      <div ref={ref} className={styles.chart} role="group" aria-label={rest['aria-label']} onPointerLeave={() => setActive(null)}>
        <div className={styles.heatmap} style={{ gridTemplateColumns: `max-content repeat(${columns.length}, minmax(0, 1fr))` }}>
          {rows.map((row, r) => (
            <div key={row} style={{ display: 'contents' }}>
              <span className={styles.heatRowLabel}>{row}</span>
              {columns.map((column, c) => {
                const v = values[r]?.[c] ?? 0;
                return (
                  <span
                    key={column}
                    tabIndex={r === 0 && c === 0 ? 0 : -1}
                    role="img"
                    aria-label={`${row} ${column}: ${valueFormat(v)}`}
                    className={styles.heatCell}
                    style={{ background: color, opacity: opacity(classOf(v)) }}
                    onPointerEnter={(event) => {
                      const host = (event.currentTarget.closest(`.${styles.chart}`) as HTMLElement).getBoundingClientRect();
                      const cell = event.currentTarget.getBoundingClientRect();
                      setActive({ r, c, x: cell.left - host.left + cell.width / 2, y: cell.bottom - host.top + 4 });
                    }}
                    onFocus={(event) => {
                      const host = (event.currentTarget.closest(`.${styles.chart}`) as HTMLElement).getBoundingClientRect();
                      const cell = event.currentTarget.getBoundingClientRect();
                      setActive({ r, c, x: cell.left - host.left + cell.width / 2, y: cell.bottom - host.top + 4 });
                    }}
                    onKeyDown={(event) => {
                      const moves: Record<string, [number, number]> = {
                        ArrowRight: [0, 1],
                        ArrowLeft: [0, -1],
                        ArrowDown: [1, 0],
                        ArrowUp: [-1, 0],
                      };
                      const move = moves[event.key];
                      if (!move) return;
                      event.preventDefault();
                      const nr = Math.max(0, Math.min(rows.length - 1, r + move[0]));
                      const nc = Math.max(0, Math.min(columns.length - 1, c + move[1]));
                      const grid = event.currentTarget.parentElement?.parentElement;
                      const target = grid?.querySelectorAll<HTMLElement>('[role="img"]')[nr * columns.length + nc];
                      target?.focus();
                    }}
                    onBlur={() => setActive(null)}
                  />
                );
              })}
            </div>
          ))}
          <span />
          {columns.map((column, c) => (
            <span key={column} className={styles.heatColLabel}>
              {c % columnLabelStep === 0 ? column : ''}
            </span>
          ))}
        </div>
        {active && width > 0 && (
          <ChartTooltip
            title={`${rows[active.r]} · ${columns[active.c]}`}
            rows={[{ label: '', value: valueFormat(values[active.r]?.[active.c] ?? 0), color, shape: 'rect' }]}
            x={active.x}
            y={active.y}
            containerWidth={width}
          />
        )}
      </div>
      <div className={styles.scaleLegend} aria-hidden="true">
        <span>{valueFormat(min)}</span>
        <span className={styles.scaleSteps}>
          {Array.from({ length: steps }, (_, k) => (
            <span key={k} className={styles.scaleStep} style={{ background: color, opacity: opacity(k) }} title={`from ${valueFormat(bounds(k))}`} />
          ))}
        </span>
        <span>{valueFormat(max)}</span>
      </div>
    </div>
  );
}
