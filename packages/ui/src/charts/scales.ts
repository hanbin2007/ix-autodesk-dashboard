/** Small, dependency-free scale helpers for the SVG charts. */

export type Scale = ((value: number) => number) & { domain: [number, number]; range: [number, number] };

export function linearScale(domain: [number, number], range: [number, number]): Scale {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const span = d1 - d0 || 1;
  const scale = ((value: number) => r0 + ((value - d0) / span) * (r1 - r0)) as Scale;
  scale.domain = domain;
  scale.range = range;
  return scale;
}

/** A 1, 2 or 5 × 10ⁿ step near rawStep (thresholds as in d3: √2, √10, √50), so headroom stays small. */
function niceStep(rawStep: number): number {
  const power = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const fraction = rawStep / power;
  const nice = fraction >= Math.sqrt(50) ? 10 : fraction >= Math.sqrt(10) ? 5 : fraction >= Math.SQRT2 ? 2 : 1;
  return nice * power;
}

/** Round tick values covering [min, max], about `count` intervals; the domain widens to the outer ticks. */
export function niceTicks(min: number, max: number, count = 5): { ticks: number[]; domain: [number, number] } {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { ticks: [0, 1], domain: [0, 1] };
  if (min === max) {
    const pad = Math.abs(min) || 1;
    min -= pad;
    max += pad;
    if (min < 0 && max - pad >= 0) min = 0;
  }
  const step = niceStep((max - min) / Math.max(1, count));
  const start = Math.floor(min / step) * step;
  const end = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= end + step / 2; v += step) ticks.push(Number(v.toFixed(10)));
  return { ticks, domain: [start, end] };
}

/** Decimals needed to show a step exactly (0.25 → 2, 5 → 0), capped at 6. */
function decimalsFor(step: number): number {
  for (let d = 0; d <= 6; d++) if (Math.abs(Math.round(step * 10 ** d) - step * 10 ** d) < 1e-6) return d;
  return 6;
}

/**
 * Axis tick text, one style per axis: full numbers under 10,000 and compact above (10K, 1.2M).
 * Precision follows the tick spacing, and compact notation is dropped when it would make two
 * ticks read the same.
 */
export function tickFormatter(ticks: number[]): (value: number) => string {
  const max = Math.max(...ticks.map(Math.abs));
  const step = ticks.length > 1 ? Math.abs(ticks[1]! - ticks[0]!) : 1;
  const decimals = decimalsFor(step);
  const full = new Intl.NumberFormat('en-US', { maximumFractionDigits: decimals, minimumFractionDigits: decimals });
  if (max >= 10_000) {
    for (let fraction = 1; fraction <= 3; fraction++) {
      const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: fraction });
      const labels = ticks.map((t) => compact.format(t));
      if (new Set(labels).size === labels.length) return (v) => compact.format(v);
    }
  }
  return (v) => full.format(v);
}

/** Rough text width for 12px UI text, used to keep labels from colliding. */
export function textWidth(text: string, fontPx = 12): number {
  return text.length * fontPx * 0.56;
}

/** Every k-th category label so labels don't overlap. */
export function labelStep(labels: string[], available: number, fontPx = 12): number {
  const widest = Math.max(1, ...labels.map((l) => textWidth(l, fontPx))) + 12;
  return Math.max(1, Math.ceil((labels.length * widest) / Math.max(1, available)));
}

/** A rect path with rounded top corners (the data end) and a square base. */
export function topRoundedRect(x: number, y: number, width: number, height: number, radius = 4): string {
  if (height <= 0 || width <= 0) return '';
  const r = Math.min(radius, width / 2, height);
  return [
    `M${x},${y + height}`,
    `V${y + r}`,
    `Q${x},${y} ${x + r},${y}`,
    `H${x + width - r}`,
    `Q${x + width},${y} ${x + width},${y + r}`,
    `V${y + height}`,
    'Z',
  ].join(' ');
}
