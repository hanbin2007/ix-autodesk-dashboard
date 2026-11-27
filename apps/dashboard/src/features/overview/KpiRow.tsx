import { Card, CardContent, Grid, Kpi, Skeleton, formatNumber } from '@ixa/ui';
import type { Alarm, OverviewData, TimeRange } from '../../data/types';
import { oeeState, targetStatus } from '../../lib/domain';
import { rangeLabels } from '../../lib/ranges';
import styles from './Overview.module.css';

interface KpiRowProps {
  data: OverviewData | undefined;
  range: TimeRange;
  activeAlarms: Alarm[];
  loading: boolean;
}

const pctChange = (now: number, before: number) => (before ? ((now - before) / before) * 100 : 0);

/** The headline numbers as an iX KPI strip: one card, four label–value rows with a state underline. */
export function KpiRow({ data, range, activeAlarms, loading }: KpiRowProps) {
  if (loading || !data) {
    return (
      <Card>
        <CardContent>
          <Grid columns={{ base: 1, sm: 2, xl: 4 }} gap={80}>
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} shape="rect" height={56} />
            ))}
          </Grid>
        </CardContent>
      </Card>
    );
  }
  const period = rangeLabels[range].previousLabel;
  const output = data.production.reduce((s, p) => s + p.output, 0);
  const plan = data.production.reduce((s, p) => s + p.plan, 0);
  const weightedOee = data.production.reduce((s, p) => s + p.oee * p.plan, 0) / Math.max(1, plan);
  const energy = data.energy.reduce((s, p) => s + Object.values(p.byLine).reduce((a, b) => a + b, 0), 0);
  const perUnit = output ? energy / output : 0;
  const critical = activeAlarms.filter((a) => a.severity === 'critical').length;
  const danger = activeAlarms.filter((a) => a.severity === 'danger').length;
  const alarmState = critical ? 'critical' : danger ? 'danger' : activeAlarms.length ? 'warning' : 'success';
  const mwh = energy >= 10_000;

  return (
    <Card>
      <CardContent>
        <Grid columns={{ base: 1, sm: 2, xl: 4 }} gap={80} className={styles.kpiStrip}>
          <Kpi
            surface={false}
            label="OEE"
            value={weightedOee}
            decimals={1}
            unit="%"
            state={oeeState(weightedOee)}
            stateLabel={weightedOee >= 85 ? 'World class' : weightedOee >= 65 ? 'Typical' : 'Low'}
            delta={{ value: weightedOee - data.previous.oee, unit: 'pt', period, goodWhen: 'up' }}
          />
          <Kpi
            surface={false}
            label="Output"
            value={output}
            unit="units"
            state={targetStatus(output / Math.max(1, plan))}
            stateLabel={`${formatNumber((output / Math.max(1, plan)) * 100, { maxDecimals: 0 })} % of plan`}
            delta={{ value: pctChange(output, data.previous.output), unit: '%', period, goodWhen: 'up' }}
          />
          <Kpi
            surface={false}
            label="Energy use"
            value={mwh ? energy / 1000 : energy}
            decimals={mwh ? 1 : 0}
            unit={mwh ? 'MWh' : 'kWh'}
            delta={{ value: pctChange(energy, data.previous.energyKwh), unit: '%', period, goodWhen: 'down' }}
            footer={`${formatNumber(perUnit, { decimals: 2 })} kWh per unit`}
          />
          <Kpi
            surface={false}
            label="Active alarms"
            value={activeAlarms.length}
            state={alarmState}
            stateLabel={critical ? `${critical} critical` : danger ? `${danger} danger` : activeAlarms.length ? 'Needs review' : 'All clear'}
            footer={
              activeAlarms.length
                ? `${activeAlarms.filter((a) => a.severity === 'warning').length} warning · ${activeAlarms.filter((a) => a.severity === 'caution').length} caution`
                : 'No unacknowledged alarms'
            }
          />
        </Grid>
      </CardContent>
    </Card>
  );
}
