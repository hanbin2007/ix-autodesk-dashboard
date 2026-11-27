import { BarChart, ChartPanel, Skeleton } from '@ixa/ui';
import { useReferenceData } from '../../hooks/useReferenceData';
import { rangeLabels } from '../../lib/ranges';
import type { OverviewData, TimeRange } from '../../data/types';
import { formatEnergy } from '../../lib/domain';
import { bucketLabel, bucketTitle } from '../../lib/time';

interface EnergyByLinePanelProps {
  data: OverviewData | undefined;
  range: TimeRange;
  lineIds: string[];
  refreshing: boolean;
}

/** Energy per bucket, stacked by line. Colors follow the line (its index), never its rank. */
export function EnergyByLinePanel({ data, range, lineIds, refreshing }: EnergyByLinePanelProps) {
  const { lines } = useReferenceData();
  const shown = lines.filter((l) => !lineIds.length || lineIds.includes(l.id));
  const points = data?.energy ?? [];
  const last = points.length - 1;
  return (
    <ChartPanel
      title="Energy by line"
      subtitle={`kWh per ${range === '24h' ? 'hour' : 'day'} · ${rangeLabels[range].label}`}
      loading={refreshing}
      table={{
        columns: [{ key: 'time', header: 'Time' }, ...shown.map((l) => ({ key: l.id, header: `${l.name} (kWh)`, numeric: true }))],
        rows: points.map((p, i) => ({
          time: bucketTitle(range, p.at, i === last),
          ...Object.fromEntries(shown.map((l) => [l.id, p.byLine[l.id] ?? 0])),
        })),
      }}
    >
      {data ? (
        <BarChart
          aria-label={`Energy use per line, ${rangeLabels[range].label.toLowerCase()}`}
          stacked
          categories={points.map((p) => bucketLabel(range, p.at))}
          categoryTitle={(i) => bucketTitle(range, points[i]!.at, i === last)}
          series={shown.map((line) => ({
            id: line.id,
            label: line.name,
            colorIndex: lines.indexOf(line),
            values: points.map((p) => p.byLine[line.id] ?? 0),
          }))}
          valueFormat={formatEnergy}
          height={280}
        />
      ) : (
        <Skeleton shape="rect" height={300} />
      )}
    </ChartPanel>
  );
}
