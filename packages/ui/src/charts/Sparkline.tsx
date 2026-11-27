import { useId } from 'react';
import { useElementSize } from '../utils/hooks';
import { chartMutedColor, chartSeriesColors } from '../tokens/tokens';
import { linearScale } from './scales';
import styles from './charts.module.css';

export interface SparklineProps {
  values: number[];
  /** Says what the trend is, e.g. "OEE over the last 12 hours, rising from 74 % to 79 %". */
  'aria-label': string;
  height?: number;
  /** Line color; the de-emphasis gray by default, with the current point in the accent. */
  color?: string;
  highlightColor?: string;
  area?: boolean;
}

/** A small trend without axes, for stat tiles. The last point is the current period. */
export function Sparkline({
  values,
  height = 32,
  color = chartMutedColor,
  highlightColor = chartSeriesColors[0],
  area = true,
  ...rest
}: SparklineProps) {
  const gradientId = useId();
  const [ref, { width }] = useElementSize<HTMLDivElement>();
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = 4;
  const x = linearScale([0, Math.max(1, values.length - 1)], [pad, Math.max(pad, width - pad)]);
  const y = linearScale(min === max ? [min - 1, max + 1] : [min, max], [height - pad, pad]);
  const points = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  const last = values.length - 1;

  return (
    <div ref={ref} role="img" aria-label={rest['aria-label']} style={{ height }}>
      {width > 0 && values.length > 1 && (
        <svg className={styles.sparkline} width={width} height={height} aria-hidden="true">
          {area && (
            <>
              <defs>
                <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor={color} stopOpacity={0.18} />
                  <stop offset="1" stopColor={color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <path d={`M${x(0)},${height}L${points.join('L')}L${x(last)},${height}Z`} fill={`url(#${gradientId})`} />
            </>
          )}
          <polyline points={points.join(' ')} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          <circle className={styles.dot} cx={x(last)} cy={y(values[last]!)} r={4} fill={highlightColor} />
        </svg>
      )}
    </div>
  );
}
