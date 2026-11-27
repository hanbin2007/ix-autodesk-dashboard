import type { TimeRange } from '../data/types';

/** How each time range is described on screen. */
export const rangeLabels: Record<TimeRange, { label: string; previousLabel: string; bucket: 'hour' | 'day' }> = {
  '24h': { label: 'Last 24 hours', previousLabel: 'vs previous 24 h', bucket: 'hour' },
  '7d': { label: 'Last 7 days', previousLabel: 'vs previous 7 d', bucket: 'day' },
  '30d': { label: 'Last 30 days', previousLabel: 'vs previous 30 d', bucket: 'day' },
};
