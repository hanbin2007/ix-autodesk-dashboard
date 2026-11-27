import {
  BarChart,
  BarList,
  Card,
  CardContent,
  CardHeader,
  ChartPanel,
  FilterBar,
  Grid,
  GridItem,
  Heatmap,
  Kpi,
  PageHeader,
  SegmentedBar,
  Skeleton,
  Stack,
  formatNumber,
} from '@ixa/ui';
import { LineFilter, LiveStatus, TimeRangeControl } from '../../components/Filters';
import { useDashboardFilters } from '../../hooks/useDashboardFilters';
import { useQuery } from '../../hooks/useQuery';
import { useReferenceData } from '../../hooks/useReferenceData';
import { useSettings } from '../../hooks/useSettings';
import { formatEnergy } from '../../lib/domain';
import { rangeLabels } from '../../lib/ranges';
import { bucketLabel, bucketTitle } from '../../lib/time';
import { api } from '../../services/api';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOURS = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'));

/** Energy use, cost and CO₂ by line and time, and when the load peaks. */
export function EnergyPage() {
  const { range, lineIds, setRange, setLineIds } = useDashboardFilters('7d');
  const [settings] = useSettings();
  const { lines, assetName } = useReferenceData();
  const { data, isFetching, isLoading, updatedAt } = useQuery(['energy', range, lineIds], () => api.getEnergy(range, lineIds), {
    refreshMs: settings.liveUpdates ? settings.refreshSeconds * 1000 : undefined,
  });
  const shown = lines.filter((l) => !lineIds.length || lineIds.includes(l.id));
  const points = data?.series ?? [];
  const last = points.length - 1;
  const total = points.reduce((s, p) => s + Object.values(p.byLine).reduce((a, b) => a + b, 0), 0);
  const byLine = shown.map((line) => ({ line, kwh: points.reduce((s, p) => s + (p.byLine[line.id] ?? 0), 0) }));
  const period = rangeLabels[range].previousLabel;
  const change = data?.previousKwh ? ((total - data.previousKwh) / data.previousKwh) * 100 : 0;

  return (
    <>
      <PageHeader
        title="Energy"
        subtitle={`Electricity use · ${rangeLabels[range].label}`}
        status={<LiveStatus live={settings.liveUpdates} updatedAt={updatedAt} fetching={isFetching} />}
      />
      <FilterBar>
        <TimeRangeControl value={range} onChange={setRange} />
        <LineFilter value={lineIds} onChange={setLineIds} />
      </FilterBar>

      <Stack gap={60}>
        <Card>
          <CardContent>
        <Grid columns={{ base: 1, sm: 2, xl: 4 }} gap={80}>
          {isLoading || !data ? (
            Array.from({ length: 4 }, (_, i) => <Skeleton key={i} shape="rect" height={56} />)
          ) : (
            <>
              <Kpi
                surface={false}
                label="Consumption"
                value={total >= 10_000 ? total / 1000 : total}
                decimals={total >= 10_000 ? 1 : 0}
                unit={total >= 10_000 ? 'MWh' : 'kWh'}
                delta={{ value: change, unit: '%', period, goodWhen: 'down' }}
              />
              <Kpi surface={false} label="Peak demand" value={data.peakKw} unit="kW" footer="Highest hourly average this week" />
              <Kpi
                surface={false}
                label="Cost"
                value={`$${formatNumber(total * data.pricePerKwh, { maxDecimals: 0 })}`}
                footer={`At $${data.pricePerKwh.toFixed(2)} per kWh`}
              />
              <Kpi
                surface={false}
                label="CO₂ emissions"
                value={(total * data.co2KgPerKwh) / 1000}
                decimals={1}
                unit="t"
                footer={`${data.co2KgPerKwh} kg per kWh, grid average`}
              />
            </>
          )}
        </Grid>
          </CardContent>
        </Card>

        <ChartPanel
          title="Consumption by line"
          subtitle={`kWh per ${range === '24h' ? 'hour' : 'day'}`}
          loading={isFetching && !isLoading}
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
              aria-label="Energy consumption per line"
              stacked
              height={300}
              categories={points.map((p) => bucketLabel(range, p.at))}
              categoryTitle={(i) => bucketTitle(range, points[i]!.at, i === last)}
              series={shown.map((line) => ({
                id: line.id,
                label: line.name,
                colorIndex: lines.indexOf(line),
                values: points.map((p) => p.byLine[line.id] ?? 0),
              }))}
              valueFormat={formatEnergy}
            />
          ) : (
            <Skeleton shape="rect" height={320} />
          )}
        </ChartPanel>

        <Grid columns={{ base: 1, xl: 3 }} gap={60}>
          <GridItem span={{ base: 1, xl: 2 }}>
            <ChartPanel
              title="Load by hour"
              subtitle="Average kW, typical week"
              table={{
                columns: [{ key: 'day', header: 'Day' }, ...HOURS.map((h) => ({ key: h, header: `${h}:00`, numeric: true }))],
                rows: (data?.loadByHour ?? []).map((row, d) => ({
                  day: WEEKDAYS[d]!,
                  ...Object.fromEntries(row.map((v, h) => [HOURS[h]!, v])),
                })),
              }}
            >
              {data ? (
                <Heatmap
                  aria-label="Average load by weekday and hour"
                  rows={WEEKDAYS}
                  columns={HOURS}
                  values={data.loadByHour}
                  columnLabelStep={3}
                  valueFormat={(v) => `${formatNumber(v)} kW`}
                />
              ) : (
                <Skeleton shape="rect" height={220} />
              )}
            </ChartPanel>
          </GridItem>
          <Card fill>
            <CardHeader title="Share by line" subtitle={rangeLabels[range].label} />
            <CardContent>
              {data ? (
                <SegmentedBar
                  aria-label="Share of consumption by line"
                  valueFormat={formatEnergy}
                  parts={byLine.map(({ line, kwh }) => ({ id: line.id, label: line.name, value: kwh, colorIndex: lines.indexOf(line) }))}
                />
              ) : (
                <Skeleton shape="rect" height={80} />
              )}
            </CardContent>
          </Card>
        </Grid>

        <Card>
          <CardHeader title="Top consumers" subtitle="Assets with the highest use in the selected range" />
          <CardContent>
            {data ? (
              <BarList
                aria-label="Top energy consuming assets"
                limit={8}
                valueFormat={formatEnergy}
                items={data.topAssets.map((t) => ({
                  id: t.assetId,
                  label: `${t.assetId} · ${assetName(t.assetId)}`,
                  value: t.kwh,
                }))}
              />
            ) : (
              <Skeleton shape="rect" height={240} />
            )}
          </CardContent>
        </Card>
      </Stack>
    </>
  );
}
