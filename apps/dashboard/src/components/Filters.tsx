import { Badge, MultiSelect, SegmentedControl, Text, formatTime } from '@ixa/ui';
import type { TimeRange } from '../data/types';
import { useReferenceData } from '../hooks/useReferenceData';
import styles from './Filters.module.css';

const rangeOptions = [
  { value: '24h', label: '24 h' },
  { value: '7d', label: '7 d' },
  { value: '30d', label: '30 d' },
] as const;

/** Time range presets; the first filter in every filter bar. */
export function TimeRangeControl({ value, onChange }: { value: TimeRange; onChange: (range: TimeRange) => void }) {
  return (
    <div className={styles.field}>
      <span className={styles.label} aria-hidden="true">
        Time range
      </span>
      <SegmentedControl aria-label="Time range" options={rangeOptions} value={value} onChange={onChange} />
    </div>
  );
}

/** Which production lines the page shows; none chosen means all. */
export function LineFilter({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const { lineOptions } = useReferenceData();
  return (
    <MultiSelect
      label="Lines"
      allLabel="All lines"
      options={lineOptions}
      value={value}
      onChange={onChange}
      width={220}
    />
  );
}

/** "Live" with the time of the last update; dims while a refresh is in flight. */
export function LiveStatus({ updatedAt, fetching, live }: { updatedAt?: number; fetching?: boolean; live: boolean }) {
  return (
    <span className={styles.live}>
      {live ? (
        <Badge type="label" variant="success" appearance="subtle" icon="live-feed">
          Live
        </Badge>
      ) : (
        <Badge type="label" variant="neutral" appearance="outline">
          Paused
        </Badge>
      )}
      {updatedAt && (
        <Text variant="body-sm" tone="secondary" className={fetching ? styles.fetching : undefined}>
          Updated {formatTime(updatedAt)}
        </Text>
      )}
    </span>
  );
}
