import { useState } from 'react';
import {
  BarChart,
  BarList,
  ChartPanel,
  Grid,
  GridItem,
  Heatmap,
  LineChart,
  Section,
  SegmentedBar,
  SegmentedControl,
  Sparkline,
  Stack,
  formatNumber,
} from '@ixa/ui';
import { Demo, DemoRow } from './Demo';
import {
  downtimeCauses,
  energyByArea,
  energyByShift,
  energyTrend,
  heatHours,
  heatValues,
  hours,
  oeeTrend,
  outputLine1,
  outputLine3,
  outputPlan,
  timeAllocation,
  weekdays,
} from './sampleData';
import styles from './UiKitPage.module.css';

const units = (v: number) => `${formatNumber(v)} units`;
const kwh = (v: number) => `${formatNumber(v)} kWh`;
const minutes = (v: number) => `${formatNumber(v)} min`;

export function ChartsSection() {
  const [barMode, setBarMode] = useState<'grouped' | 'stacked'>('grouped');

  const outputSeries = [
    { id: 'line-1', label: 'Line 1', values: outputLine1 },
    { id: 'line-3', label: 'Line 3', values: outputLine3 },
    { id: 'plan', label: 'Plan', values: outputPlan, muted: true },
  ];

  return (
    <Section
      title="Charts"
      description="Thin marks, one y-axis, a legend for two or more series, hover and keyboard readouts, and a table view."
    >
      <Grid columns={{ base: 1, xl: 2 }} gap={60}>
        <Demo title="Line chart" description="Change over time. Area wash, a muted plan and a target line.">
          <LineChart
            aria-label="Output per hour today for Line 1 and Line 3 against plan"
            categories={hours}
            series={outputSeries}
            valueFormat={units}
            referenceLines={[{ value: 140, label: 'Target 140 units' }]}
            area
          />
        </Demo>

        <Demo
          title="Bar chart"
          description="Amounts across categories, grouped or stacked."
        >
          <DemoRow className={styles.chartControls}>
            <SegmentedControl
              aria-label="Bar layout"
              size="sm"
              value={barMode}
              onChange={setBarMode}
              options={[
                { value: 'grouped', label: 'Grouped' },
                { value: 'stacked', label: 'Stacked' },
              ]}
            />
          </DemoRow>
          {barMode === 'grouped' ? (
            <BarChart
              aria-label="Energy per shift and weekday"
              categories={weekdays}
              series={[
                { id: 'early', label: 'Early shift', values: energyByShift.early },
                { id: 'late', label: 'Late shift', values: energyByShift.late },
                { id: 'night', label: 'Night shift', values: energyByShift.night },
              ]}
              valueFormat={kwh}
            />
          ) : (
            <BarChart
              aria-label="Energy per area and weekday, stacked"
              categories={weekdays}
              stacked
              series={[
                { id: 'assembly', label: 'Assembly', values: energyByArea.assembly },
                { id: 'paint', label: 'Paint shop', values: energyByArea.paint },
                { id: 'machining', label: 'Machining', values: energyByArea.machining },
              ]}
              valueFormat={kwh}
            />
          )}
        </Demo>
      </Grid>

      <Grid columns={{ base: 1, lg: 2 }} gap={60}>
        <Demo title="Bar list" description="Ranked amounts with the value at the tip; the tail folds into Other.">
          <BarList aria-label="Downtime by cause this week" items={downtimeCauses} valueFormat={minutes} limit={5} />
        </Demo>
        <Demo title="Segmented bar" description="One whole in up to six parts.">
          <Stack gap={80}>
            <SegmentedBar aria-label="Time allocation of Line 3 this week" parts={timeAllocation} valueFormat={(v) => `${v} h`} />
            <SegmentedBar
              aria-label="Shift target progress"
              variant="thin"
              showLegend={false}
              parts={[
                { id: 'done', label: 'Produced', value: 1284 },
                { id: 'left', label: 'Remaining', value: 496, color: 'var(--si-sys-color-background-active)' },
              ]}
              valueFormat={units}
            />
          </Stack>
        </Demo>
      </Grid>

      <Grid columns={{ base: 1, xl: 3 }} gap={60}>
        <GridItem span={{ base: 1, xl: 2 }}>
          <Demo title="Heatmap" description="Load by weekday and hour, one hue. Arrow keys move between cells.">
            <Heatmap
              aria-label="Plant load in kW by weekday and hour"
              rows={weekdays}
              columns={heatHours}
              values={heatValues}
              valueFormat={(v) => `${formatNumber(v)} kW`}
              columnLabelStep={3}
            />
          </Demo>
        </GridItem>
        <Demo title="Sparkline" description="A small trend for stat tiles; the last point is now.">
          <Stack gap={60}>
            <div>
              <p className={styles.note}>OEE, last 12 h</p>
              <Sparkline values={oeeTrend} aria-label="OEE over 12 hours, rising from 74.2 % to 79.1 %" />
            </div>
            <div>
              <p className={styles.note}>Energy per shift</p>
              <Sparkline values={energyTrend} area={false} aria-label="Energy per shift, falling from 1,210 kWh to 1,106 kWh" />
            </div>
          </Stack>
        </Demo>
      </Grid>

      <ChartPanel
        title="Output per hour"
        subtitle="Line 1 and Line 3 today · switch to the table view at the top right"
        table={{
          columns: [
            { key: 'hour', header: 'Hour' },
            { key: 'line1', header: 'Line 1 (units)', numeric: true },
            { key: 'line3', header: 'Line 3 (units)', numeric: true },
            { key: 'plan', header: 'Plan (units)', numeric: true },
          ],
          rows: hours.map((hour, i) => ({
            hour,
            line1: outputLine1[i]!,
            line3: outputLine3[i]!,
            plan: outputPlan[i]!,
          })),
        }}
      >
        <LineChart
          aria-label="Output per hour for Line 1 and Line 3 against plan"
          categories={hours}
          series={outputSeries}
          valueFormat={units}
          height={240}
        />
      </ChartPanel>
    </Section>
  );
}
