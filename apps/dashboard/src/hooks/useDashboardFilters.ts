import { useCallback } from 'react';
import { useSearchParams } from 'react-router';
import type { TimeRange } from '../data/types';
import { useReferenceData } from './useReferenceData';

const RANGES: TimeRange[] = ['24h', '7d', '30d'];

/**
 * The time range and line filter, kept in the URL (?range=7d&lines=L1,L3) so a filtered view can
 * be shared and survives a reload. Unknown or repeated line ids in the URL are ignored.
 */
export function useDashboardFilters(defaultRange: TimeRange = '24h') {
  const { validLineIds } = useReferenceData();
  const [params, setParams] = useSearchParams();
  const rangeParam = params.get('range') as TimeRange | null;
  const range = rangeParam && RANGES.includes(rangeParam) ? rangeParam : defaultRange;
  const lineIds = validLineIds((params.get('lines') ?? '').split(',').filter(Boolean));

  const set = useCallback(
    (key: string, value: string | null) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value) next.set(key, value);
          else next.delete(key);
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  return {
    range,
    lineIds,
    setRange: (value: TimeRange) => set('range', value === defaultRange ? null : value),
    setLineIds: (ids: string[]) => set('lines', ids.length ? validLineIds(ids).join(',') : null),
  };
}
