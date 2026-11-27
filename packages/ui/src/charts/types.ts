import { chartMutedColor, chartSeriesColors } from '../tokens/tokens';

export interface ChartSeries {
  /** Stable id. Color follows the series, so keep ids and order stable across filters. */
  id: string;
  label: string;
  /** One value per category; null for a gap. */
  values: Array<number | null>;
  /** A CSS color. Defaults to the series slot color from the validated chart palette. */
  color?: string;
  /** Palette slot (0-based) to use instead of the series position. */
  colorIndex?: number;
  /** De-emphasis series (target, plan, previous period): gray and dashed. */
  muted?: boolean;
}

export function seriesColor(series: ChartSeries, index: number): string {
  if (series.color) return series.color;
  if (series.muted) return chartMutedColor;
  const slot = series.colorIndex ?? index;
  return chartSeriesColors[slot % chartSeriesColors.length]!;
}

export type ValueFormatter = (value: number) => string;
