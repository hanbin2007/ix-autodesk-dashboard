import { formatDate, formatDateTime, formatTime } from '@ixa/ui';
import type { TimeRange } from '../data/types';

/** Axis label for a time bucket: "14:00" for hours, "Nov 20" for days. */
export function bucketLabel(range: TimeRange, at: string): string {
  return range === '24h' ? formatTime(new Date(at)) : formatDate(new Date(at));
}

/** Tooltip heading for a time bucket. */
export function bucketTitle(range: TimeRange, at: string, isCurrent = false): string {
  const date = new Date(at);
  const text = range === '24h' ? `${formatDateTime(date)}–${formatTime(date.getTime() + 3_600_000)}` : formatDate(date);
  return isCurrent ? `${text} (so far)` : text;
}

/** Shift name for a time: A 06–14, B 14–22, C 22–06. */
export function shiftAt(time: number): { name: string; hours: string } {
  const h = new Date(time).getHours();
  if (h >= 6 && h < 14) return { name: 'Shift A', hours: '06:00–14:00' };
  if (h >= 14 && h < 22) return { name: 'Shift B', hours: '14:00–22:00' };
  return { name: 'Shift C', hours: '22:00–06:00' };
}
