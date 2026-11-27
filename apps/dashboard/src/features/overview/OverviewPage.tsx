import { Button, FilterBar, Grid, GridItem, IconButton, MessageBar, PageHeader, Section, Stack, useToast } from '@ixa/ui';
import { LineFilter, LiveStatus, TimeRangeControl } from '../../components/Filters';
import { useActiveAlarms } from '../../hooks/useActiveAlarms';
import { useDashboardFilters } from '../../hooks/useDashboardFilters';
import { useQuery } from '../../hooks/useQuery';
import { useReferenceData } from '../../hooks/useReferenceData';
import { useSettings } from '../../hooks/useSettings';
import { downloadCsv } from '../../lib/csv';
import { rangeLabels } from '../../lib/ranges';
import { shiftAt } from '../../lib/time';
import { api } from '../../services/api';
import { DowntimeCard } from './DowntimeCard';
import { EnergyByLinePanel } from './EnergyByLinePanel';
import { KpiRow } from './KpiRow';
import { LineStatusCard } from './LineStatusCard';
import { MaintenanceDueCard } from './MaintenanceDueCard';
import { ProductionPanel } from './ProductionPanel';
import { QuickActions } from './QuickActions';
import { RecentAlarmsCard } from './RecentAlarmsCard';

/** Plant overview: KPIs, output against plan, line status, energy, downtime, alarms and maintenance. */
export function OverviewPage() {
  const { range, lineIds, setRange, setLineIds } = useDashboardFilters('24h');
  const { site, lines, lineName } = useReferenceData();
  const [settings] = useSettings();
  const toast = useToast();
  const overview = useQuery(['overview', range, lineIds], () => api.getOverview(range, lineIds), {
    refreshMs: settings.liveUpdates ? settings.refreshSeconds * 1000 : undefined,
  });
  const { alarms } = useActiveAlarms();
  const scopedAlarms = lineIds.length ? alarms.filter((a) => lineIds.includes(a.lineId)) : alarms;
  const urgent = scopedAlarms.filter((a) => a.severity === 'critical' || a.severity === 'danger');
  const shift = shiftAt(Date.now());

  const exportCsv = () => {
    // Only export a result that matches the filters on screen.
    if (!overview.data || overview.isPreviousData) return;
    downloadCsv(
      `plant-output-${range}.csv`,
      ['Time', 'Output (units)', 'Plan (units)', 'OEE (%)'],
      overview.data.production.map((p) => [p.at, p.output, p.plan, p.oee]),
    );
    toast.show({ title: 'Export ready', message: `${rangeLabels[range].label}, ${overview.data.production.length} rows.`, type: 'success' });
  };

  const scopeLabel =
    lineIds.length === 0 || lineIds.length === lines.length
      ? 'All lines'
      : lineIds.map(lineName).join(', ');

  return (
    <>
      <PageHeader
        title="Plant overview"
        subtitle={`${site.name} · ${shift.name} (${shift.hours}) · ${scopeLabel}`}
        status={<LiveStatus live={settings.liveUpdates} updatedAt={overview.updatedAt} fetching={overview.isFetching} />}
        actions={
          <>
            <IconButton icon="refresh" label="Refresh" variant="secondary" loading={overview.isFetching} onClick={overview.refetch} />
            <Button variant="secondary" icon="export" onClick={exportCsv} disabled={!overview.data || overview.isPreviousData}>
              Export CSV
            </Button>
          </>
        }
      />
      <FilterBar>
        <TimeRangeControl value={range} onChange={setRange} />
        <LineFilter value={lineIds} onChange={setLineIds} />
      </FilterBar>

      <Stack gap={80}>
        {urgent.length > 0 && (
          <MessageBar
            type={urgent.some((a) => a.severity === 'critical') ? 'critical' : 'danger'}
            title={`${urgent.length} urgent ${urgent.length === 1 ? 'alarm needs' : 'alarms need'} attention`}
            action={
              <Button size="sm" variant="secondary" href="/alarms">
                View alarms
              </Button>
            }
          >
            {urgent
              .slice(0, 2)
              .map((a) => `${a.assetId} · ${a.message}`)
              .join('; ')}
            {urgent.length > 2 ? `; and ${urgent.length - 2} more.` : '.'}
          </MessageBar>
        )}

        <KpiRow data={overview.data} range={range} activeAlarms={scopedAlarms} loading={overview.isLoading} />

        <Section title="Production" description={`${rangeLabels[range].label} · ${scopeLabel}`}>
          <Grid columns={{ base: 1, xl: 3 }} gap={60}>
            <GridItem span={{ base: 1, xl: 2 }}>
              <ProductionPanel data={overview.data} range={range} refreshing={overview.isFetching && !overview.isLoading} />
            </GridItem>
            <LineStatusCard data={overview.data} lineIds={lineIds} />
          </Grid>
        </Section>

        <Section title="Energy and downtime" description={rangeLabels[range].label}>
          <Grid columns={{ base: 1, xl: 3 }} gap={60}>
            <GridItem span={{ base: 1, xl: 2 }}>
              <EnergyByLinePanel data={overview.data} range={range} lineIds={lineIds} refreshing={overview.isFetching && !overview.isLoading} />
            </GridItem>
            <DowntimeCard data={overview.data} />
          </Grid>
        </Section>

        <Section title="Alarms and maintenance" description="What needs attention now">
          <Grid columns={{ base: 1, lg: 2 }} gap={60}>
            <RecentAlarmsCard alarms={scopedAlarms} />
            <MaintenanceDueCard lineIds={lineIds} />
          </Grid>
        </Section>

        <QuickActions />
      </Stack>
    </>
  );
}
