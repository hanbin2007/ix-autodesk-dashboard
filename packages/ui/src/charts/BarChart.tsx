import { useId } from 'react';
import type { PointerEvent } from 'react';
import { cx } from '../utils/cx';
import { formatNumber } from '../utils/format';
import { useElementSize } from '../utils/hooks';
import { XLabels, YGrid } from './Axes';
import { ChartTooltip, tooltipText, useCategoryFocus } from './ChartTooltip';
import type { TooltipRow } from './ChartTooltip';
import { Legend } from './Legend';
import { labelStep, linearScale, niceTicks, textWidth, tickFormatter, topRoundedRect } from './scales';
import { seriesColor } from './types';
import type { ChartSeries, ValueFormatter } from './types';
import styles from './charts.module.css';

export interface BarChartProps {
  categories: string[];
  series: ChartSeries[];
  'aria-label': string;
  /** Stack the series in one column per category (part-to-whole over time). */
  stacked?: boolean;
  height?: number;
  valueFormat?: ValueFormatter;
  /** Show the total in the tooltip (stacked). */
  showTotal?: boolean;
  categoryTitle?: (index: number) => string;
  className?: string;
}

const MARGIN = { top: 12, bottom: 28, right: 8 };
const MAX_BAR = 24;
const GAP = 2;

/**
 * Columns for comparing amounts across categories, grouped or stacked. Bars are at most 24px
 * thick, rounded at the data end and square at the baseline, with a 2px surface gap between fills.
 * Positive values only.
 */
export function BarChart({
  categories,
  series,
  stacked = false,
  height = 260,
  valueFormat = (v) => formatNumber(v),
  showTotal = stacked,
  categoryTitle = (i) => categories[i] ?? '',
  className,
  ...rest
}: BarChartProps) {
  const liveId = useId();
  const [ref, { width }] = useElementSize<HTMLDivElement>();
  const focus = useCategoryFocus(categories.length);
  const n = categories.length;

  const totals = categories.map((_, c) => series.reduce((sum, s) => sum + Math.max(0, s.values[c] ?? 0), 0));
  const max = stacked ? Math.max(0, ...totals) : Math.max(0, ...series.flatMap((s) => s.values.map((v) => v ?? 0)));
  const { ticks, domain } = niceTicks(0, max || 1, 5);
  const format = tickFormatter(ticks);
  const left = Math.max(...ticks.map((t) => textWidth(format(t)))) + 14;
  const right = width - MARGIN.right;
  const plotBottom = height - MARGIN.bottom;
  const y = linearScale(domain, [plotBottom, MARGIN.top]);

  const band = n > 0 ? (right - left) / n : 0;
  const groups = stacked ? 1 : Math.max(1, series.length);
  // The whole group stays inside its category band (which is also its hover target): on narrow
  // charts the gap between bars shrinks first, then the bars.
  const groupSpace = band * 0.8;
  const barGap = groups > 1 ? Math.min(GAP, (groupSpace * 0.2) / (groups - 1)) : 0;
  const barWidth = Math.max(1, Math.min(MAX_BAR, (groupSpace - barGap * (groups - 1)) / groups));
  const groupWidth = barWidth * groups + barGap * (groups - 1);
  const center = (c: number) => left + band * c + band / 2;
  const positions = categories.map((_, c) => center(c));
  const step = labelStep(categories, right - left);

  const index = focus.index;
  const rows: TooltipRow[] =
    index === null
      ? []
      : [
          ...series.map((s, i) => ({
            label: s.label,
            value: s.values[index] == null ? 'No data' : valueFormat(s.values[index] as number),
            color: seriesColor(s, i),
            shape: 'rect' as const,
          })),
          ...(showTotal && series.length > 1
            ? [{ label: 'Total', value: valueFormat(totals[index]!), color: 'transparent', shape: 'rect' as const }]
            : []),
        ];

  const onPointerMove = (event: PointerEvent<SVGRectElement>) => {
    const rect = event.currentTarget.ownerSVGElement!.getBoundingClientRect();
    const c = Math.floor((event.clientX - rect.left - left) / band);
    focus.setIndex(Math.max(0, Math.min(n - 1, c)));
  };

  const bars: Array<{ key: string; d: string; color: string; c: number }> = [];
  categories.forEach((_, c) => {
    if (stacked) {
      let base = 0;
      const visible = series.map((s, i) => ({ s, i, v: Math.max(0, s.values[c] ?? 0) })).filter((x) => x.v > 0);
      visible.forEach(({ s, i, v }, k) => {
        const yTop = y(base + v);
        const yBase = y(base);
        const isTop = k === visible.length - 1;
        // 2px surface gap above every segment but the top one, never eating a small segment whole.
        const segment = yBase - yTop;
        const gap = isTop ? 0 : Math.min(GAP, Math.max(0, segment - 1));
        const h = segment - gap;
        const x = center(c) - barWidth / 2;
        const top = yTop + gap;
        bars.push({
          key: `${s.id}-${c}`,
          d: isTop ? topRoundedRect(x, top, barWidth, h) : `M${x},${top}h${barWidth}v${Math.max(0, h)}h${-barWidth}Z`,
          color: seriesColor(s, i),
          c,
        });
        base += v;
      });
    } else {
      series.forEach((s, i) => {
        const v = Math.max(0, s.values[c] ?? 0);
        if (v <= 0) return;
        const x = center(c) - groupWidth / 2 + i * (barWidth + barGap);
        bars.push({ key: `${s.id}-${c}`, d: topRoundedRect(x, y(v), barWidth, plotBottom - y(v)), color: seriesColor(s, i), c });
      });
    }
  });

  return (
    <div className={className}>
      {series.length > 1 && <Legend items={series.map((s, i) => ({ label: s.label, color: seriesColor(s, i), shape: 'rect' }))} />}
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
          <svg className={cx(styles.svg, index !== null && styles.dimmed)} width={width} height={height} aria-hidden="true">
            {index !== null && (
              <rect
                className={styles.bandHover}
                x={left + band * index + 1}
                y={MARGIN.top}
                width={Math.max(0, band - 2)}
                height={plotBottom - MARGIN.top}
                rx={2}
              />
            )}
            <YGrid ticks={ticks} y={y} left={left} right={right} format={format} />
            <XLabels labels={categories} positions={positions} y={plotBottom + 8} step={step} />
            {bars.map((bar) => (
              <path key={bar.key} d={bar.d} fill={bar.color} className={cx(styles.bar, bar.c === index && styles.barActive)} />
            ))}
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
          <ChartTooltip title={categoryTitle(index)} rows={rows} x={center(index) + barWidth / 2} y={MARGIN.top} containerWidth={width} />
        )}
        <div id={liveId} className="ixa-visually-hidden" aria-live="polite">
          {index !== null ? tooltipText(categoryTitle(index), rows) : ''}
        </div>
      </div>
    </div>
  );
}
