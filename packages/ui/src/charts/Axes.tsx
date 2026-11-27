import type { Scale } from './scales';
import styles from './charts.module.css';

interface YGridProps {
  ticks: number[];
  y: Scale;
  left: number;
  right: number;
  format: (value: number) => string;
}

/** Horizontal hairline grid with tick labels on the left; the zero line is the baseline. */
export function YGrid({ ticks, y, left, right, format }: YGridProps) {
  return (
    <g>
      {ticks.map((tick) => {
        const py = Math.round(y(tick)) + 0.5;
        return (
          <g key={tick}>
            <line className={tick === 0 ? styles.baseline : styles.grid} x1={left} x2={right} y1={py} y2={py} />
            <text className={styles.tick} x={left - 8} y={py} dy="0.32em" textAnchor="end">
              {format(tick)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

interface XLabelsProps {
  labels: string[];
  positions: number[];
  y: number;
  step: number;
}

/** Category labels along the bottom, every `step`-th one (the last always shows when it fits). */
export function XLabels({ labels, positions, y, step }: XLabelsProps) {
  return (
    <g>
      {labels.map((label, i) => {
        const show = i % step === 0;
        if (!show) return null;
        return (
          <text key={i} className={styles.tick} x={positions[i]} y={y} textAnchor="middle" dy="0.71em">
            {label}
          </text>
        );
      })}
    </g>
  );
}
