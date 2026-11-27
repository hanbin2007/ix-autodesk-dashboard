import { useState } from 'react';
import {
  Checkbox,
  CheckboxGroup,
  Grid,
  Icon,
  Input,
  MultiSelect,
  Radio,
  RadioGroup,
  SearchInput,
  SegmentedControl,
  Section,
  Select,
  Slider,
  Stack,
  Textarea,
  Toggle,
} from '@ixa/ui';
import type { SegmentedControlVariant, SelectOption } from '@ixa/ui';
import { Demo, DemoRow } from './Demo';
import styles from './UiKitPage.module.css';

const lineOptions = [
  { value: 'line-1', label: 'Line 1 · Stamping' },
  { value: 'line-2', label: 'Line 2 · Welding' },
  { value: 'line-3', label: 'Line 3 · Assembly' },
  { value: 'line-4', label: 'Line 4 · Painting', description: 'Idle until 14:00' },
  { value: 'line-5', label: 'Line 5 · Packaging' },
  { value: 'line-6', label: 'Line 6 · Machining', disabled: true },
];

const siteOptions = [
  { value: 'riverside', label: 'Riverside' },
  { value: 'northgate', label: 'Northgate' },
  { value: 'lakeview', label: 'Lakeview' },
  { value: 'harbor', label: 'Harbor' },
];

const deviceOptions: SelectOption[] = [
  { value: 'drive', label: 'Drive', icon: 'drive' },
  { value: 'robot', label: 'Robot', icon: 'robotic-arm' },
  { value: 'sensor', label: 'Sensor', icon: 'sensor' },
  { value: 'gauge', label: 'Pressure gauge', icon: 'gauge' },
  { value: 'meter', label: 'Energy meter', icon: 'electrical-energy' },
];

const crewOptions = [
  { value: 'am', label: 'Alex Morgan' },
  { value: 'ps', label: 'Priya Shah' },
  { value: 'tr', label: 'Tomás Ruiz' },
];

const alarmKinds = ['Temperature', 'Pressure', 'Vibration'] as const;
const channels = ['Email', 'Text message', 'HMI banner'] as const;
const soundLines = ['Line 1', 'Line 2', 'Line 3'] as const;
type SoundLine = (typeof soundLines)[number];

const segmentVariants: SegmentedControlVariant[] = [
  'primary',
  'secondary',
  'tertiary',
  'subtle-primary',
  'subtle-secondary',
  'subtle-tertiary',
];

const rangeOptions = [
  { value: '24h', label: '24 h' },
  { value: '7d', label: '7 d' },
  { value: '30d', label: '30 d' },
] as const;
type Range = (typeof rangeOptions)[number]['value'];

const signed = (v: number) => `${v > 0 ? '+' : ''}${v} %`;

export function FormsSection() {
  const [name, setName] = useState('Spindle motor');
  const [setpoint, setSetpoint] = useState('95');
  const [power, setPower] = useState('42.6');
  const [alarmText, setAlarmText] = useState('Spindle above 65 °C. Check the coolant flow.');
  const [search, setSearch] = useState('');
  const [line, setLine] = useState<string | null>('line-3');
  const [device, setDevice] = useState<string | null>('drive');
  const [sites, setSites] = useState<string[]>(['riverside']);
  const [lines, setLines] = useState<string[]>(['line-1', 'line-2', 'line-3', 'line-5']);
  const [alarms, setAlarms] = useState<string[]>(['Temperature']);
  const [notify, setNotify] = useState<string[]>(['Email']);
  const [shift, setShift] = useState('b');
  const [email, setEmail] = useState(true);
  const [sound, setSound] = useState<Record<SoundLine, boolean>>({ 'Line 1': true, 'Line 2': false, 'Line 3': true });
  const [limit, setLimit] = useState(65);
  const [offset, setOffset] = useState(5);
  const [fan, setFan] = useState(2);
  const [range, setRange] = useState<Range>('24h');
  const [view, setView] = useState<'chart' | 'table'>('chart');

  const setpointNumber = Number(setpoint);
  const setpointInvalid = setpoint.trim() === '' || Number.isNaN(setpointNumber) || setpointNumber > 120;
  const powerNumber = Number(power);
  const powerInvalid = power.trim() === '' || Number.isNaN(powerNumber) || powerNumber > 45;
  const allAlarms = alarms.length === alarmKinds.length;
  const soundOn = soundLines.filter((l) => sound[l]);
  const soundMixed = soundOn.length > 0 && soundOn.length < soundLines.length;
  const toggleIn = (list: string[], item: string) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

  return (
    <Section title="Forms" description="Always show a label; placeholders are hints only. Validation says what happened and how to fix it.">
      <Grid columns={{ base: 1, lg: 2 }} gap={60}>
        <Demo title="Text input" description="Helper and validation text under the field; a counter when there is a limit.">
          <Grid columns={{ base: 1, md: 2 }} gap={60}>
            <Input
              label="Asset name"
              value={name}
              maxLength={32}
              onChange={(event) => setName(event.target.value)}
              helperText="Shown in alarms and reports."
              required
            />
            <Input
              label="Max temperature"
              inputMode="decimal"
              value={setpoint}
              onChange={(event) => setSetpoint(event.target.value)}
              end="°C"
              invalidText={setpointInvalid ? 'Enter a number up to 120.' : undefined}
              validText={!setpointInvalid ? 'Within the motor rating.' : undefined}
            />
            <Input
              label="Power limit"
              inputMode="decimal"
              value={power}
              onChange={(event) => setPower(event.target.value)}
              end="kW"
              invalidText={powerInvalid ? 'Enter a number up to the line maximum of 45 kW.' : undefined}
              warningText={!powerInvalid && powerNumber > 40 ? 'Close to the line maximum of 45 kW.' : undefined}
              validText={!powerInvalid && powerNumber <= 40 ? 'Leaves headroom for the line.' : undefined}
            />
            <Input
              label="Gateway address"
              defaultValue="10.4.12.7"
              start={<Icon name="link" size="sm" />}
              infoText="Changes apply after a restart."
            />
            <Input label="Serial number" value="SN-20419-B" readOnly />
            <Input label="Firmware" value="4.2.1" disabled />
          </Grid>
        </Demo>

        <Demo title="Search and text area">
          <Stack gap={60}>
            <SearchInput
              aria-label="Search assets"
              placeholder="Search assets"
              value={search}
              onValueChange={setSearch}
              helperText={search ? `Searching for “${search}”. Press Escape to clear.` : undefined}
            />
            <Input
              label="Alarm text on the HMI"
              value={alarmText}
              maxLength={60}
              onChange={(event) => setAlarmText(event.target.value)}
              helperText="One short sentence. Operators read it at a glance."
            />
            <Textarea
              label="Shift notes"
              placeholder="What should the next shift know?"
              helperText="Visible to everyone on Line 3."
              maxLength={200}
              defaultValue="Spindle M-204 ran hot after 10:30. Coolant topped up."
            />
          </Stack>
        </Demo>
      </Grid>

      <Demo title="Select and multi-select" description="Type to jump, arrows to move, Enter to choose. Chosen values show as chips; the clear button empties the field.">
        <Grid columns={{ base: 1, md: 2, xl: 4 }} gap={60}>
          <Select
            label="Production line"
            options={lineOptions}
            value={line}
            onChange={setLine}
            clearable
            placeholder="Choose a line"
            helperText={line ? `Value: ${line}` : 'No line chosen'}
          />
          <Select
            label="Device type"
            options={deviceOptions}
            value={device}
            onChange={setDevice}
            clearable
            placeholder="Any type"
          />
          <MultiSelect label="Sites" options={siteOptions} value={sites} onChange={setSites} allLabel="All sites" />
          <MultiSelect
            label="Lines in the report"
            options={lineOptions}
            value={lines}
            onChange={setLines}
            allLabel="All lines"
            helperText={`${lines.length} of ${lineOptions.length} lines`}
          />
          <Select label="Unit" options={[{ value: 'c', label: '°C' }, { value: 'f', label: '°F' }]} defaultValue="c" size="sm" />
          <Select
            label="Report owner"
            options={[{ value: 'a', label: 'Alex Morgan' }]}
            required
            invalidText="Choose an owner."
          />
          <MultiSelect label="Shift crew" options={crewOptions} defaultValue={['am', 'ps']} readOnly />
          <Select label="Locked field" options={lineOptions} defaultValue="line-1" disabled />
        </Grid>
      </Demo>

      <Demo title="Checkbox, radio and toggle" description="Checkboxes and radios apply on save; toggles apply at once.">
        <div className={styles.formColumns}>
          <CheckboxGroup label="Alarm types" helperText="You are notified about these.">
            <Checkbox
              label="All alarm types"
              checked={allAlarms}
              indeterminate={alarms.length > 0 && !allAlarms}
              onChange={() => setAlarms(allAlarms ? [] : [...alarmKinds])}
            />
            <div className={styles.nested}>
              {alarmKinds.map((kind) => (
                <Checkbox
                  key={kind}
                  label={kind}
                  checked={alarms.includes(kind)}
                  onChange={() => setAlarms(toggleIn(alarms, kind))}
                />
              ))}
            </div>
            <Checkbox label="Archived rules" disabled checked readOnly />
          </CheckboxGroup>
          <Stack gap={60}>
            <CheckboxGroup
              label="Notify by"
              required
              direction="row"
              invalidText={notify.length === 0 ? 'Choose at least one channel.' : undefined}
              validText={notify.length > 0 ? `${notify.length} of ${channels.length} channels` : undefined}
            >
              {channels.map((channel) => (
                <Checkbox
                  key={channel}
                  label={channel}
                  checked={notify.includes(channel)}
                  onChange={() => setNotify(toggleIn(notify, channel))}
                />
              ))}
            </CheckboxGroup>
            <RadioGroup label="Shift" value={shift} onChange={setShift} orientation="horizontal">
              <Radio value="a" label="Early" />
              <Radio value="b" label="Late" />
              <Radio value="c" label="Night" />
            </RadioGroup>
            <RadioGroup label="Export format" defaultValue="csv" disabled>
              <Radio value="csv" label="CSV" />
              <Radio value="pdf" label="PDF" />
            </RadioGroup>
          </Stack>
          <Stack gap={20}>
            <Toggle label="Email alerts" description="Danger and critical alarms" checked={email} onChange={setEmail} />
            <Toggle
              label="Alarm sound, all lines"
              description={soundMixed ? `On for ${soundOn.join(' and ')}` : undefined}
              checked={soundOn.length === soundLines.length}
              indeterminate={soundMixed}
              onChange={(on) => setSound({ 'Line 1': on, 'Line 2': on, 'Line 3': on })}
            />
            <div className={styles.nested}>
              {soundLines.map((l) => (
                <Toggle key={l} label={l} checked={sound[l]} onChange={(on) => setSound({ ...sound, [l]: on })} />
              ))}
            </div>
            <Toggle label="Maintenance mode" disabled />
          </Stack>
        </div>
      </Demo>

      <Grid columns={{ base: 1, lg: 2 }} gap={60}>
        <Demo title="Slider" description="Markers show the steps; the fill starts at the reference value.">
          <Stack gap={80}>
            <Slider
              label="Temperature limit"
              min={40}
              max={90}
              step={0.5}
              value={limit}
              onChange={setLimit}
              formatValue={(v) => `${v.toFixed(1)} °C`}
              showLimits
              warningText={limit > 80 ? 'Above the rated 80 °C.' : undefined}
            />
            <Slider
              label="Conveyor speed offset"
              min={-20}
              max={20}
              value={offset}
              onChange={setOffset}
              traceReference={0}
              marker={[-20, -10, 0, 10, 20]}
              formatValue={signed}
              showLimits
              helperText="The fill starts at the nominal speed."
            />
            <Slider
              label="Cooling fan stage"
              min={0}
              max={4}
              value={fan}
              onChange={setFan}
              marker={[0, 1, 2, 3, 4]}
              formatValue={(v) => (v === 0 ? 'Off' : `Stage ${v}`)}
            />
          </Stack>
        </Demo>

        <Demo title="Segmented control" description="One choice from a few. Same value in every variant here.">
          {segmentVariants.map((variant) => (
            <DemoRow key={variant} label={variant}>
              <SegmentedControl
                aria-label={`Time range, ${variant}`}
                variant={variant}
                value={range}
                onChange={setRange}
                options={rangeOptions}
              />
            </DemoRow>
          ))}
          <DemoRow label="Icon only">
            <SegmentedControl
              aria-label="View"
              size="sm"
              value={view}
              onChange={setView}
              options={[
                { value: 'chart', label: 'Chart', icon: 'linechart', iconOnly: true },
                { value: 'table', label: 'Table', icon: 'table', iconOnly: true },
              ]}
            />
            <span className={styles.note}>
              Showing {range} as {view}
            </span>
          </DemoRow>
        </Demo>
      </Grid>
    </Section>
  );
}
