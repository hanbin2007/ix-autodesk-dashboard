import { useId } from 'react';
import type { PointerEvent } from 'react';
import { cx } from '../utils/cx';
import { formatNumber } from '../utils/format';
import { useElementSize } from '../utils/hooks';
import { XLabels, YGrid } from './Axes';
import { ChartTooltip, tooltipText, useCategoryFocus } from './ChartTooltip';
import type { TooltipRow } from './ChartTooltip';
import { Legend } from './Legend';
import { labelStep, linearScale, niceTicks, textWidth, tickFormatter } from './scales';
import { seriesColor } from './types';
import type { ChartSeries, ValueFormatter } from './types';
import styles from './charts.module.css';

export interface ReferenceLine {
  value: number;
  label: string;
}

export interface LineChartProps {
  /** X positions in order (times, dates). */
  categories: string[];
  series: ChartSeries[];
  /** Accessible name: what the chart shows. */
  'aria-label': string;
  /** Total height including the x-axis band. */
  height?: number;
  /** Formats values in the tooltip and direct labels (add the unit here). */
  valueFormat?: ValueFormatter;
  /** A 10 % wash under each non-muted line. */
  area?: boolean;
  yMin?: number;
  yMax?: number;
  referenceLines?: ReferenceLine[];
  /** Label line ends with the series name (only when they don't collide; max 4 series). */
  directLabels?: boolean;
  /** Tooltip heading for a category (defaults to the category label). */
  categoryTitle?: (index: number) => string;
  className?: string;
}

const MARGIN = { top: 12, bottom: 28 };

/** Change over time for one to four series. One y-axis, always. */
export function LineChart({
  categories,
  series,
  height = 260,
  valueFormat = (v) => formatNumber(v),
  area = false,
  yMin,
  yMax,
  referenceLines = [],
  directLabels = true,
  categoryTitle = (i) => categories[i] ?? '',
  className,
  ...rest
}: LineChartProps) {
  const liveId = useId();
  const [ref, { width }] = useElementSize<HTMLDivElement>();
  const focus = useCategoryFocus(categories.length);

  const values = series.flatMap((s) => s.values.filter((v): v is number => v != null));
  const refValues = referenceLines.map((r) => r.value);
  const dataMin = Math.min(...values, ...refValues);
  const dataMax = Math.max(...values, ...refValues);
  const { ticks, domain } = niceTicks(yMin ?? Math.min(0, dataMin), yMax ?? dataMax, 5);
  const format = tickFormatter(ticks);
  const left = Math.max(...ticks.map((t) => textWidth(format(t)))) + 14;
  const plotBottom = height - MARGIN.bottom;
  const y = linearScale(domain, [plotBottom, MARGIN.top]);

  // Direct labels at line ends: only when they separate by at least 14px.
  const ends = series
    .map((s, i) => {
      let last = s.values.length - 1;
      while (last >= 0 && s.values[last] == null) last--;
      return last >= 0 ? { label: s.label, y: y(s.values[last] as number), color: seriesColor(s, i) } : null;
    })
    .filter((e): e is { label: string; y: number; color: string } => e !== null);
  const sortedEnds = [...ends].sort((a, b) => a.y - b.y);
  const separated = sortedEnds.every((e, i) => i === 0 || e.y - sortedEnds[i - 1]!.y >= 14);
  const showLabels = directLabels && series.length > 1 && series.length <= 4 && separated && width > 360;
  const right = width - (showLabels ? Math.max(...ends.map((e) => textWidth(e.label))) + 16 : 12);

  const n = categories.length;
  const xAt = (i: number) => (n <= 1 ? (left + right) / 2 : left + (i * (right - left)) / (n - 1));
  const positions = categories.map((_, i) => xAt(i));
  const step = labelStep(categories, right - left);

  const pathFor = (vals: Array<number | null>) => {
    let d = '';
    let pen = false;
    vals.forEach((v, i) => {
      if (v == null) {
        pen = false;
        return;
      }
      d += `${pen ? 'L' : 'M'}${xAt(i).toFixed(1)},${y(v).toFixed(1)}`;
      pen = true;
    });
    return d;
  };

  const areaFor = (vals: Array<number | null>) => {
    // One closed shape per unbroken run of values.
    const runs: Array<Array<[number, number]>> = [];
    let run: Array<[number, number]> = [];
    vals.forEach((v, i) => {
      if (v == null) {
        if (run.length) runs.push(run);
        run = [];
      } else run.push([xAt(i), y(v)]);
    });
    if (run.length) runs.push(run);
    const base = y(Math.max(domain[0], 0));
    return runs
      .map((r) => `M${r[0]![0]},${base}` + r.map(([px, py]) => `L${px.toFixed(1)},${py.toFixed(1)}`).join('') + `L${r[r.length - 1]![0]},${base}Z`)
      .join('');
  };

  const index = focus.index;
  const rows: TooltipRow[] =
    index === null
      ? []
      : series.map((s, i) => ({
          label: s.label,
          value: s.values[index] == null ? 'No data' : valueFormat(s.values[index] as number),
          color: seriesColor(s, i),
          shape: s.muted ? 'dashed' : 'line',
        }));

  const onPointerMove = (event: PointerEvent<SVGRectElement>) => {
    const rect = event.currentTarget.ownerSVGElement!.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const i = n <= 1 ? 0 : Math.round(((px - left) / (right - left)) * (n - 1));
    focus.setIndex(Math.max(0, Math.min(n - 1, i)));
  };

  return (
    <div className={className}>
      {series.length > 1 && (
        <Legend items={series.map((s, i) => ({ label: s.label, color: seriesColor(s, i), shape: s.muted ? 'dashed' : 'line' }))} />
      )}
      <div
        ref={ref}
        className={styles.chart}
        role="group"
        aria-label={`${rest['aria-label']}. Use the arrow keys to read values.`}
        aria-describedby={liveId}
        style={{ height }}
        {...focus.containerProps}
      >
        {width > 0 && (
          <svg className={styles.svg} width={width} height={height} aria-hidden="true">
            <YGrid ticks={ticks} y={y} left={left} right={right} format={format} />
            <XLabels labels={categories} positions={positions} y={plotBottom + 8} step={step} />
            {referenceLines.map((r) => (
              <g key={r.label}>
                <line className={styles.refLine} x1={left} x2={right} y1={Math.round(y(r.value)) + 0.5} y2={Math.round(y(r.value)) + 0.5} />
                <text className={styles.refLabel} x={right - 4} y={y(r.value) - 6} textAnchor="end">
                  {r.label}
                </text>
              </g>
            ))}
            {area &&
              series.map((s, i) =>
                s.muted ? null : <path key={`a-${s.id}`} d={areaFor(s.values)} fill={seriesColor(s, i)} fillOpacity={0.1} />,
              )}
            {series.map((s, i) => (
              <path
                key={s.id}
                d={pathFor(s.values)}
                className={cx(styles.line, s.muted && styles.lineMuted)}
                stroke={seriesColor(s, i)}
              />
            ))}
            {showLabels &&
              ends.map((e) => (
                <text key={e.label} className={styles.directLabel} x={right + 8} y={e.y} dy="0.32em">
                  {e.label}
                </text>
              ))}
            {index !== null && (
              <g>
                <line className={styles.crosshair} x1={xAt(index)} x2={xAt(index)} y1={MARGIN.top} y2={plotBottom} />
                {series.map((s, i) =>
                  s.values[index] == null ? null : (
                    <circle
                      key={s.id}
                      className={styles.dot}
                      cx={xAt(index)}
                      cy={y(s.values[index] as number)}
                      r={4}
                      fill={seriesColor(s, i)}
                    />
                  ),
                )}
              </g>
            )}
            <rect
              className={styles.hit}
              x={left}
              y={MARGIN.top}
              width={Math.max(0, right - left)}
              height={Math.max(0, plotBottom - MARGIN.top)}
              onPointerMove={onPointerMove}
              onPointerLeave={() => focus.setIndex(null)}
            />
          </svg>
        )}
        {index !== null && width > 0 && (
          <ChartTooltip title={categoryTitle(index)} rows={rows} x={xAt(index)} y={MARGIN.top} containerWidth={width} />
        )}
        <div id={liveId} className="ixa-visually-hidden" aria-live="polite">
          {index !== null ? tooltipText(categoryTitle(index), rows) : ''}
        </div>
      </div>
    </div>
  );
}
