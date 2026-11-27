import { BarList, Card, CardContent, CardHeader, Divider, SegmentedBar, Skeleton, Stack, Text } from '@ixa/ui';
import type { OverviewData } from '../../data/types';
import { formatDuration } from '../../lib/domain';

/** Where the time went: running vs stops, and the biggest causes of downtime. */
export function DowntimeCard({ data }: { data: OverviewData | undefined }) {
  return (
    <Card fill>
      <CardHeader title="Time and downtime" subtitle="Line hours in the selected range" />
      <CardContent>
        {data ? (
          <Stack gap={60}>
            <SegmentedBar
              aria-label="Time allocation across lines"
              valueFormat={(h) => `${Math.round(h)} h`}
              parts={[
                { id: 'running', label: 'Running', value: data.allocation.running },
                { id: 'idle', label: 'Idle', value: data.allocation.idle },
                { id: 'planned', label: 'Planned stop', value: data.allocation.plannedStop },
                { id: 'unplanned', label: 'Unplanned stop', value: data.allocation.unplannedStop },
              ]}
            />
            <Divider />
            <Stack gap={40}>
              <Text variant="h5" as="h4">
                Downtime by cause
              </Text>
              <BarList
                aria-label="Downtime by cause"
                limit={6}
                valueFormat={formatDuration}
                items={data.downtime.map((d) => ({ id: d.id, label: d.label, value: d.minutes }))}
              />
            </Stack>
          </Stack>
        ) : (
          <Skeleton shape="rect" height={280} />
        )}
      </CardContent>
    </Card>
  );
}
