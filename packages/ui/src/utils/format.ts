/**
 * Number formatting that follows the design system's content rules:
 * values carry their unit after a space (42.6 kW, 73.5 °C, 98.2 %).
 */

const LOCALE = 'en-US';

export function formatNumber(value: number, options: { decimals?: number; maxDecimals?: number } = {}): string {
  const { decimals, maxDecimals = 1 } = options;
  return new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: decimals ?? 0,
    maximumFractionDigits: decimals ?? maxDecimals,
  }).format(value);
}

/** 1,284 · 12.9K · 4.2M */
export function formatCompact(value: number, maxDecimals = 1): string {
  if (Math.abs(value) < 10_000) return formatNumber(value, { maxDecimals: 0 });
  return new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumFractionDigits: maxDecimals }).format(value);
}

/** A value with its unit after a space: "42.6 kW". Percent also takes the space: "98.2 %". */
export function formatValue(value: number, unit?: string, options?: { decimals?: number; maxDecimals?: number }): string {
  const text = formatNumber(value, options);
  return unit ? `${text} ${unit}` : text;
}

export function formatPercent(value: number, decimals = 1): string {
  return `${formatNumber(value, { decimals })} %`;
}

/** Signed change: "+4.2 %" or "−1.3 kW" (with a real minus sign). */
export function formatDelta(value: number, unit?: string, decimals = 1): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '±';
  return `${sign}${formatValue(Math.abs(value), unit, { decimals })}`;
}

const timeFormat = new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit', hour12: false });
const dateFormat = new Intl.DateTimeFormat(LOCALE, { month: 'short', day: 'numeric' });
const dateYearFormat = new Intl.DateTimeFormat(LOCALE, { month: 'short', day: 'numeric', year: 'numeric' });
const dateTimeFormat = new Intl.DateTimeFormat(LOCALE, {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

export const formatTime = (date: Date | number) => timeFormat.format(date);
/** "Mar 4"; with `{ year: true }` "Mar 4, 2026", for dates that may lie in another year. */
export const formatDate = (date: Date | number, options: { year?: boolean } = {}) =>
  (options.year ? dateYearFormat : dateFormat).format(date);
export const formatDateTime = (date: Date | number) => dateTimeFormat.format(date);

/** "just now", "5 min ago", "3 h ago", "2 d ago" */
export function formatRelative(date: Date | number, now: number = Date.now()): string {
  const diff = Math.max(0, now - +date);
  const min = Math.round(diff / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}
