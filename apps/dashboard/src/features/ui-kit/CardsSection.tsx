import { useState } from 'react';
import {
  ActionCard,
  Badge,
  Card,
  CardAccordion,
  CardContent,
  CardFooter,
  CardHeader,
  cx,
  EventList,
  EventListItem,
  Grid,
  KeyValueList,
  Kpi,
  PushCard,
  Section,
  SegmentedControl,
  Sparkline,
  useToast,
} from '@ixa/ui';
import type { CardVariant, IconName } from '@ixa/ui';
import { Demo, DemoRow } from './Demo';
import { energyTrend, oeeTrend } from './sampleData';
import styles from './UiKitPage.module.css';

/** One machine per card variant, so each status strip carries a matching message. */
const cardSamples: Array<{ variant: Exclude<CardVariant, 'outline'>; title: string; text: string }> = [
  { variant: 'base', title: 'Paint booth', text: 'Idle since 09:40' },
  { variant: 'accent', title: 'CNC mill 4', text: 'Changeover to part 7731' },
  { variant: 'success', title: 'Press 1', text: 'Running · 42.6 kW' },
  { variant: 'information', title: 'Palletizer', text: 'Firmware 4.2.1 available' },
  { variant: 'caution', title: 'Transfer robot', text: 'Slow cycle · 8 % behind' },
  { variant: 'warning', title: 'Spindle M-204', text: 'Overheating · 73.5 °C' },
  { variant: 'danger', title: 'Weld cell B', text: 'Fault 2117' },
  { variant: 'critical', title: 'Air compressor', text: 'Pressure loss · 5.1 bar' },
  { variant: 'neutral', title: 'Label printer', text: 'Off for service' },
];

const tasks: Array<{ id: string; icon: IconName; heading: string; subheading: string }> = [
  { id: 'device', icon: 'sensor', heading: 'Add device', subheading: 'Connect a sensor or drive' },
  { id: 'order', icon: 'maintenance', heading: 'Create work order', subheading: 'For one asset or a line' },
  { id: 'recipe', icon: 'import', heading: 'Import recipe', subheading: 'From a CSV or XML file' },
];

const templates: Array<{ id: string; icon: IconName; heading: string; subheading: string }> = [
  { id: 'shift', icon: 'tasks-done', heading: 'Shift summary', subheading: 'Output, OEE and stops' },
  { id: 'energy', icon: 'electrical-energy', heading: 'Energy report', subheading: 'kWh per line and unit' },
  { id: 'downtime', icon: 'stopwatch', heading: 'Downtime report', subheading: 'Causes and minutes' },
];

const openAlarms = [
  { id: 'a1', status: 'critical' as const, text: 'Air compressor · Pressure loss' },
  { id: 'a2', status: 'danger' as const, text: 'Weld cell B · Fault 2117' },
  { id: 'a3', status: 'warning' as const, text: 'Spindle M-204 · Above 65 °C' },
  { id: 'a4', status: 'caution' as const, text: 'Transfer robot · Slow cycle' },
];

/** What the card accordion demo opens: the asset's details. */
const spindleDetails = [
  { label: 'Asset', value: 'M-204 · Spindle drive' },
  { label: 'Location', value: 'Line 2 · Cell 4' },
  { label: 'Limit', value: '65 °C' },
  { label: 'Last service', value: '12 Oct 2026' },
  { label: 'Next service', value: '11 Jan 2027' },
  { label: 'Operating hours', value: '18,402 h' },
];

const stripKpis = [
  { id: 'oee', label: 'OEE', value: 79.1, unit: '%', decimals: 1, state: 'success' as const },
  { id: 'output', label: 'Output', value: 1284, unit: 'units', state: 'accent' as const },
  { id: 'power', label: 'Power', value: 42.6, unit: 'kW', decimals: 1, state: 'neutral' as const },
  { id: 'temp', label: 'Spindle temperature', value: 73.5, unit: '°C', decimals: 1, state: 'warning' as const },
  { id: 'scrap', label: 'Scrap rate', value: 1.8, unit: '%', decimals: 1, state: 'caution' as const },
  { id: 'alarms', label: 'Active alarms', value: 4, state: 'danger' as const },
];

export function CardsSection() {
  const toast = useToast();
  const [chrome, setChrome] = useState<'filled' | 'outline'>('filled');
  const [selectedLine, setSelectedLine] = useState<string | null>('Line 3');
  const [template, setTemplate] = useState('shift');
  const [alarmsOpen, setAlarmsOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [focusKpi, setFocusKpi] = useState('oee');

  const outline = chrome === 'outline';
  const focused = stripKpis.find((k) => k.id === focusKpi)!;

  return (
    <Section title="Cards and KPIs" description="Cards group a small chunk of information: same size in a grid, never nested, no shadow.">
      <Demo bare title="Card" description="Status variants add the iX color strip along the top. Filled is the dashboard default; outline is lighter.">
        <DemoRow>
          <SegmentedControl
            aria-label="Card chrome"
            size="sm"
            value={chrome}
            onChange={setChrome}
            options={[
              { value: 'filled', label: 'Filled' },
              { value: 'outline', label: 'Outline' },
            ]}
          />
        </DemoRow>
        <Grid minColumnWidth={200} gap={50}>
          {cardSamples.map((sample) => (
            <Card key={sample.variant} variant={sample.variant} outline={outline}>
              <CardHeader title={sample.title} subtitle={`variant="${sample.variant}"`} titleSize="h5" />
              <CardContent>{sample.text}</CardContent>
            </Card>
          ))}
        </Grid>
        <Grid minColumnWidth={200} gap={50}>
          {['Line 1', 'Line 2', 'Line 3'].map((line) => (
            <Card key={line} outline={outline} onClick={() => setSelectedLine(line)} selected={selectedLine === line}>
              <CardHeader title={line} subtitle="Clickable" icon="plant" />
              <CardContent>{selectedLine === line ? 'Selected' : 'Select this line'}</CardContent>
              <CardFooter>Updated 2 minutes ago</CardFooter>
            </Card>
          ))}
        </Grid>
      </Demo>

      <Grid columns={{ base: 1, xl: 2 }} gap={60}>
        <Demo bare title="Action card" description="A pressable card that starts a task, or picks one option of a few.">
          <Grid minColumnWidth={180} gap={50}>
            {tasks.map((task) => (
              <ActionCard
                key={task.id}
                fill
                icon={task.icon}
                heading={task.heading}
                subheading={task.subheading}
                onClick={() => toast.show({ title: task.heading, message: 'This would open the task.' })}
              />
            ))}
          </Grid>
          <Grid minColumnWidth={180} gap={50}>
            {templates.map((item) => (
              <ActionCard
                key={item.id}
                fill
                outline={false}
                icon={item.icon}
                heading={item.heading}
                subheading={item.subheading}
                selected={template === item.id}
                onClick={() => setTemplate(item.id)}
              />
            ))}
          </Grid>
          <p className={styles.note}>
            Report template: {templates.find((t) => t.id === template)?.heading}. The first row is outline (iX default), the second filled.
          </p>
        </Demo>

        <Demo bare title="Push card" description="A count that needs attention, with an optional list that expands.">
          <Grid minColumnWidth={220} gap={50}>
            <PushCard
              fill
              variant="danger"
              icon="alarm"
              notification={openAlarms.length}
              heading="Open alarms"
              subheading="Line 1 to Line 3 and utilities"
              titleAction={<Badge type="label" variant="critical">1 critical</Badge>}
              expanded={alarmsOpen}
              onExpandedChange={setAlarmsOpen}
              expandLabel={alarmsOpen ? 'Hide open alarms' : 'Show open alarms'}
            >
              <EventList itemHeight="S" compact aria-label="Open alarms">
                {openAlarms.map((alarm) => (
                  <EventListItem key={alarm.id} status={alarm.status}>
                    {alarm.text}
                  </EventListItem>
                ))}
              </EventList>
            </PushCard>
            <PushCard
              fill
              variant="warning"
              outline={false}
              icon="maintenance"
              notification={7}
              heading="Work orders due"
              subheading="3 of them today"
              expandLabel="Show work orders due"
            >
              <p className={styles.note}>WO-1031 Bearing check · WO-1038 Coolant pump · WO-1040 Filter change</p>
            </PushCard>
            <PushCard
              fill
              variant="success"
              icon="sensor"
              notification={214}
              heading="Devices online"
              subheading="All devices report values"
              onClick={() => toast.show({ title: 'Devices', message: '214 of 214 devices online.', type: 'success' })}
            />
          </Grid>
        </Demo>
      </Grid>

      <Demo
        bare
        title="Card accordion"
        description="An expand bar at the bottom of a card that opens a 240 px area with more details (iX ix-card-accordion)."
      >
        {/* Top-aligned, so the closed card keeps its own height and the open one grows by 240px. */}
        <Grid minColumnWidth={260} gap={50} style={{ alignItems: 'start' }}>
          <Card variant="warning" outline={outline}>
            <CardHeader title="Spindle M-204" subtitle="Overheating since 10:31" icon="maintenance" />
            <CardContent>73.5 °C · 8.5 °C above its limit</CardContent>
            <CardAccordion
              expanded={detailsOpen}
              onExpandedChange={setDetailsOpen}
              expandLabel="Spindle M-204 details"
            >
              <div className={styles.accordionDetails}>
                <KeyValueList items={spindleDetails} aria-label="Spindle M-204 details" />
              </div>
            </CardAccordion>
          </Card>
          <Card outline={outline}>
            <CardHeader title="Press 1" subtitle="Running" icon="plant" />
            <CardContent>42.6 kW · 1,284 units this shift</CardContent>
            <CardAccordion expandLabel="Press 1 shift notes">
              <p className={cx(styles.note, styles.accordionDetails)}>
                Tool change at 08:15. Die temperature back in range at 08:40. No stops since.
              </p>
            </CardAccordion>
          </Card>
        </Grid>
        <p className={styles.note}>
          The first card starts closed (controlled); the second starts open, as iX does. The chrome follows the
          Filled / Outline switch above.
        </p>
      </Demo>

      <Demo bare title="KPI strip" description="Several KPIs in one card, as a dashboard header row. Horizontal: label left, value right.">
        <Card>
          <CardHeader title="Line 3 · Assembly" subtitle={`Shift B · updated 10:42 · selected: ${focused.label}`} icon="plant" />
          <CardContent>
            <Grid columns={{ base: 1, sm: 2, lg: 3, xxl: 6 }} gap={60} className={styles.kpiStrip}>
              {stripKpis.map((kpi) => (
                <Kpi
                  key={kpi.id}
                  surface={false}
                  label={kpi.label}
                  value={kpi.value}
                  unit={kpi.unit}
                  decimals={kpi.decimals}
                  state={kpi.state}
                  onClick={() => setFocusKpi(kpi.id)}
                  aria-pressed={focusKpi === kpi.id}
                />
              ))}
            </Grid>
          </CardContent>
        </Card>
        <Card>
          <CardHeader title="Riverside plant" subtitle="Vertical: label centered over the value" icon="global-plant" />
          <CardContent>
            <Grid columns={{ base: 2, md: 4 }} gap={60} className={styles.kpiStrip}>
              <Kpi surface={false} orientation="vertical" label="Lines running" value="5 of 6" state="success" />
              <Kpi surface={false} orientation="vertical" label="Plant load" value={1.92} decimals={2} unit="MW" />
              <Kpi surface={false} orientation="vertical" label="Compressed air" value={5.1} decimals={1} unit="bar" state="critical" />
              <Kpi surface={false} orientation="vertical" label="Water use" value={18.4} decimals={1} unit="m³/h" state="information" />
            </Grid>
          </CardContent>
        </Card>
      </Demo>

      <Demo bare title="KPI tile" description="One KPI on its own surface, with its state in words, the change and a trend.">
        <Grid columns={{ base: 1, sm: 2, xl: 4 }} gap={50}>
          <Kpi
            label="OEE"
            value={79.1}
            unit="%"
            decimals={1}
            state="success"
            stateLabel="On target"
            delta={{ value: 2.4, unit: '%', period: 'vs last week', goodWhen: 'up' }}
            trend={<Sparkline values={oeeTrend} aria-label="OEE over 12 hours, rising from 74.2 % to 79.1 %" />}
          />
          <Kpi
            label="Energy per shift"
            value={1106}
            unit="kWh"
            state="accent"
            delta={{ value: -8.6, unit: '%', period: 'vs last week', goodWhen: 'down' }}
            trend={<Sparkline values={energyTrend} aria-label="Energy per shift, falling from 1,210 kWh to 1,106 kWh" />}
          />
          <Kpi
            label="Spindle temperature"
            value={73.5}
            unit="°C"
            decimals={1}
            state="warning"
            stateLabel="Above 65 °C"
            delta={{ value: 6.1, unit: '°C', period: 'in 1 h', goodWhen: 'down' }}
          />
          <Kpi
            label="Active alarms"
            value={4}
            state="danger"
            stateLabel="2 critical"
            footer="Oldest 41 min ago"
          />
        </Grid>
      </Demo>
    </Section>
  );
}
