import { ChartPanel, LineChart, Skeleton, formatNumber } from '@ixa/ui';
import { rangeLabels } from '../../lib/ranges';
import type { OverviewData, TimeRange } from '../../data/types';
import { bucketLabel, bucketTitle } from '../../lib/time';

interface ProductionPanelProps {
  data: OverviewData | undefined;
  range: TimeRange;
  refreshing: boolean;
}

/** Output against plan over the selected range. */
export function ProductionPanel({ data, range, refreshing }: ProductionPanelProps) {
  const points = data?.production ?? [];
  const last = points.length - 1;
  return (
    <ChartPanel
      title="Production output"
      subtitle={`Units per ${range === '24h' ? 'hour' : 'day'} · ${rangeLabels[range].label}`}
      loading={refreshing}
      table={{
        columns: [
          { key: 'time', header: 'Time' },
          { key: 'output', header: 'Output (units)', numeric: true },
          { key: 'plan', header: 'Plan (units)', numeric: true },
          { key: 'oee', header: 'OEE (%)', numeric: true },
        ],
        rows: points.map((p, i) => ({ time: bucketTitle(range, p.at, i === last), output: p.output, plan: p.plan, oee: p.oee })),
      }}
    >
      {data ? (
        <LineChart
          aria-label={`Production output and plan, ${rangeLabels[range].label.toLowerCase()}`}
          categories={points.map((p) => bucketLabel(range, p.at))}
          categoryTitle={(i) => bucketTitle(range, points[i]!.at, i === last)}
          series={[
            { id: 'output', label: 'Output', values: points.map((p) => p.output) },
            { id: 'plan', label: 'Plan', values: points.map((p) => p.plan), muted: true },
          ]}
          valueFormat={(v) => `${formatNumber(v)} units`}
          area
          height={280}
        />
      ) : (
        <Skeleton shape="rect" height={300} />
      )}
    </ChartPanel>
  );
}
