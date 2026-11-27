import { useState } from 'react';
import type { CSSProperties } from 'react';
import { formatNumber } from '../utils/format';
import { useElementSize } from '../utils/hooks';
import { chartSeriesColors, chartSeriesInk } from '../tokens/tokens';
import { ChartTooltip } from './ChartTooltip';
import { Legend } from './Legend';
import { textWidth } from './scales';
import type { ValueFormatter } from './types';
import styles from './charts.module.css';

export interface SegmentPart {
  id: string;
  label: string;
  value: number;
  color?: string;
  colorIndex?: number;
}

export interface SegmentedBarProps {
  parts: SegmentPart[];
  'aria-label': string;
  valueFormat?: ValueFormatter;
  /** tall (28px, shares printed inside when they fit) or thin (8px, no text). */
  variant?: 'tall' | 'thin';
  /** Text inside tall blocks: the share or the amount. */
  inside?: 'share' | 'value';
  showLegend?: boolean;
}

/** One whole split into up to six parts (time allocation, shares). */
export function SegmentedBar({
  parts,
  valueFormat = (v) => formatNumber(v),
  variant = 'tall',
  inside = 'share',
  showLegend = true,
  ...rest
}: SegmentedBarProps) {
  const [ref, { width }] = useElementSize<HTMLDivElement>();
  // The active part is tracked by id, so it survives (or cleanly disappears) when parts change.
  const [activeId, setActiveId] = useState<string | null>(null);
  const total = parts.reduce((sum, p) => sum + Math.max(0, p.value), 0) || 1;
  const visible = parts.map((p, i) => ({ ...p, slot: p.colorIndex ?? i })).filter((p) => p.value > 0);
  const gapTotal = 2 * Math.max(0, visible.length - 1);

  const shareText = (v: number) => `${formatNumber((v / total) * 100, { maxDecimals: 0 })} %`;
  const describe = (p: SegmentPart) => `${p.label}: ${valueFormat(p.value)} (${shareText(p.value)})`;

  const activeIndex = visible.findIndex((p) => p.id === activeId);
  const activePart = activeIndex >= 0 ? visible[activeIndex] : undefined;
  let activeX = 0;
  if (activePart) {
    for (let i = 0; i < activeIndex; i++) activeX += (visible[i]!.value / total) * (width - gapTotal) + 2;
    activeX += ((activePart.value / total) * (width - gapTotal)) / 2;
  }
  const setActive = (index: number | null) => setActiveId(index === null ? null : (visible[index]?.id ?? null));

  return (
    <div>
      <div
        ref={ref}
        role="group"
        aria-label={rest['aria-label']}
        className={styles.chart}
        onPointerLeave={() => setActive(null)}
      >
        <div className={styles.segmented}>
          {visible.map((part, i) => {
            const color = part.color ?? chartSeriesColors[part.slot % chartSeriesColors.length]!;
            const blockWidth = (part.value / total) * (width - gapTotal);
            const text = inside === 'share' ? shareText(part.value) : valueFormat(part.value);
            const fits = variant === 'tall' && blockWidth > textWidth(text) + 14;
            return (
              <div
                key={part.id}
                tabIndex={0}
                role="img"
                aria-label={describe(part)}
                className={variant === 'thin' ? `${styles.segment} ${styles.segmentThin}` : styles.segment}
                style={
                  {
                    flex: `${part.value} 1 0`,
                    background: color,
                    // Text inside a fill: the series' ink token (white or black, 4.5:1 in each theme).
                    color: part.color ? 'var(--si-sys-color-text-primary)' : chartSeriesInk[part.slot % chartSeriesInk.length],
                  } as CSSProperties
                }
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              >
                {fits && text}
              </div>
            );
          })}
        </div>
        {activePart && width > 0 && (
          <ChartTooltip
            title={activePart.label}
            rows={[
              {
                label: shareText(activePart.value),
                value: valueFormat(activePart.value),
                color: activePart.color ?? chartSeriesColors[activePart.slot % chartSeriesColors.length]!,
                shape: 'rect',
              },
            ]}
            x={activeX}
            y={variant === 'tall' ? 34 : 14}
            containerWidth={width}
          />
        )}
      </div>
      {showLegend && (
        <Legend
          className={styles.legendBelow}
          items={visible.map((p) => ({
            label: p.label,
            color: p.color ?? chartSeriesColors[p.slot % chartSeriesColors.length]!,
            shape: 'rect',
          }))}
        />
      )}
    </div>
  );
}
