import { useState } from 'react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  EventList,
  EventListItem,
  Grid,
  KeyValueList,
  ProgressBar,
  Section,
  Skeleton,
  Spinner,
  Stack,
  StatusLabel,
  useToast,
} from '@ixa/ui';
import type { BadgeVariant, ProgressSize, ProgressStatus, StatusVariant } from '@ixa/ui';
import { Demo, DemoRow } from './Demo';
import styles from './UiKitPage.module.css';

const badgeVariants: StatusVariant[] = ['accent', 'critical', 'danger', 'warning', 'caution', 'success', 'information', 'neutral'];
const glyphVariants: Array<{ variant: BadgeVariant; label: string }> = [
  { variant: 'critical', label: 'Critical' },
  { variant: 'danger', label: 'Danger' },
  { variant: 'error', label: 'Error' },
  { variant: 'warning', label: 'Warning' },
  { variant: 'caution', label: 'Caution' },
  { variant: 'information', label: 'Information' },
  { variant: 'success', label: 'Success' },
];
const filterNames = ['Critical', 'Danger', 'Warning', 'Caution', 'Information'] as const;
const filterVariant: Record<(typeof filterNames)[number], StatusVariant> = {
  Critical: 'critical',
  Danger: 'danger',
  Warning: 'warning',
  Caution: 'caution',
  Information: 'information',
};
const initialTags = ['Line 3', 'Motors', 'Shift B', 'High priority'];
const initialApplied = ['Line: Line 3', 'Last 24 h', 'Type: Motors'];

const circleSizes: ProgressSize[] = ['xs', 'sm', 'md', 'lg', 'xl'];
const circleStatuses: Array<{ status: ProgressStatus; label: string; value: number; helper: string }> = [
  { status: 'base', label: 'Firmware update', value: 45, helper: '18 of 40 devices' },
  { status: 'success', label: 'Nightly backup', value: 100, helper: 'Done at 02:14' },
  { status: 'information', label: 'Calibration', value: 30, helper: 'Step 3 of 10' },
  { status: 'warning', label: 'Historian disk', value: 82, helper: '82 % used' },
  { status: 'error', label: 'Recipe upload', value: 61, helper: 'Stopped at 61 %' },
  { status: 'paused', label: 'Batch 4711', value: 37, helper: 'Paused by operator' },
];

const events = [
  { id: 'e1', status: 'critical' as const, title: 'Air compressor · Pressure loss', time: '10:41', where: 'Utilities', detail: 'Below 5.2 bar. Lines 1–3 stop within 10 minutes.' },
  { id: 'e2', status: 'danger' as const, title: 'Weld cell B · Fault 2117', time: '10:36', where: 'Line 2', detail: 'Wire feed blocked. Reset after checking the feeder.' },
  { id: 'e3', status: 'warning' as const, title: 'Spindle M-204 · Above 65 °C', time: '10:31', where: 'Line 3', detail: '73.5 °C and rising 0.4 °C per minute.' },
  { id: 'e4', status: 'caution' as const, title: 'Transfer robot · Slow cycle', time: '10:12', where: 'Line 1', detail: 'Cycle time 8 % above plan for 20 minutes.' },
  { id: 'e5', status: 'information' as const, title: 'CNC mill 4 · Changeover started', time: '09:58', where: 'Line 6', detail: 'Part 7731, about 25 minutes.' },
];

export function DisplaySection() {
  const toast = useToast();
  const [filters, setFilters] = useState<string[]>(['Critical', 'Danger']);
  const [tags, setTags] = useState(initialTags);
  const [applied, setApplied] = useState(initialApplied);
  const [selectedEvent, setSelectedEvent] = useState('e3');

  return (
    <Section title="Data display" description="Status always comes as a word or icon, never color alone.">
      <Grid columns={{ base: 1, lg: 2 }} gap={60}>
        <Demo title="Badge" description="Read-only status, category or count. Label badges take the iX pill look.">
          {(['filled', 'subtle', 'outline'] as const).map((appearance) => (
            <DemoRow key={appearance} label={appearance}>
              {badgeVariants.map((variant) => (
                <Badge type="label" key={variant} variant={variant} appearance={appearance}>
                  {variant}
                </Badge>
              ))}
            </DemoRow>
          ))}
          <DemoRow label="With icon">
            <Badge type="label" variant="success" icon="success">
              Running
            </Badge>
            <Badge type="label" variant="warning" icon="warning">
              Overheating
            </Badge>
            <Badge type="label" variant="danger" icon="alarm" outline>
              Fault 2117
            </Badge>
            <Badge type="label" variant="information" icon="maintenance" outline>
              Service due
            </Badge>
            <Badge type="label" variant="neutral" icon="clock">
              Shift B
            </Badge>
          </DemoRow>
          <DemoRow label="Status icon">
            {glyphVariants.map(({ variant, label }) => (
              <Badge key={variant} type="status-icon" variant={variant} aria-label={label} />
            ))}
          </DemoRow>
          <DemoRow label="Outline icon">
            {glyphVariants.map(({ variant, label }) => (
              <Badge key={variant} type="status-icon" variant={variant} outline aria-label={label} />
            ))}
          </DemoRow>
          <DemoRow label="Counter">
            <Badge type="counter" variant="accent">
              3
            </Badge>
            <Badge type="counter" variant="danger">
              {128}
            </Badge>
            <Badge type="counter" variant="critical" max={999}>
              {1250}
            </Badge>
            <Badge type="counter" variant="neutral" appearance="subtle">
              12
            </Badge>
            <Badge type="counter" variant="warning" border>
              7
            </Badge>
          </DemoRow>
          <DemoRow label="Dot, pulse">
            <Badge type="dot" variant="danger" aria-label="New alarms" />
            <Badge type="dot" variant="success" aria-label="Online" />
            <Badge type="dot" variant="critical" pulse aria-label="Live critical alarm" />
            <Badge type="counter" variant="critical" pulse>
              2
            </Badge>
            <Badge type="status-icon" variant="critical" pulse aria-label="Critical alarm, unacknowledged" />
          </DemoRow>
        </Demo>

        <Demo title="Chip" description="Filters and tags users can select or remove.">
          <DemoRow label="Toggle">
            {filterNames.map((name) => (
              <Chip
                key={name}
                selected={filters.includes(name)}
                onClick={() => setFilters(filters.includes(name) ? filters.filter((f) => f !== name) : [...filters, name])}
              >
                {name}
              </Chip>
            ))}
          </DemoRow>
          <p className={styles.note}>Showing: {filters.length ? filters.join(', ') : 'all severities'}</p>
          <DemoRow label="Applied filter">
            {applied.map((filter) => (
              <Chip key={filter} filter onClose={() => setApplied(applied.filter((f) => f !== filter))}>
                {filter}
              </Chip>
            ))}
            {applied.length < initialApplied.length && (
              <Button size="sm" variant="tertiary" onClick={() => setApplied(initialApplied)}>
                Reset filters
              </Button>
            )}
          </DemoRow>
          <DemoRow label="Tags">
            {tags.map((tag) => (
              <Chip variant="neutral" key={tag} icon="flag" onClose={() => setTags(tags.filter((t) => t !== tag))}>
                {tag}
              </Chip>
            ))}
            {tags.length < initialTags.length && (
              <Button size="sm" variant="tertiary" onClick={() => setTags(initialTags)}>
                Reset tags
              </Button>
            )}
          </DemoRow>
          <DemoRow label="Filled">
            {filterNames.map((name) => (
              <Chip key={name} variant={filterVariant[name]}>
                {name}
              </Chip>
            ))}
            <Chip variant="accent">Accent</Chip>
          </DemoRow>
          <DemoRow label="Outline">
            <Chip variant="danger" icon="alarm" outline>
              Fault
            </Chip>
            <Chip variant="warning" icon="warning" outline>
              Overheating
            </Chip>
            <Chip variant="success" icon="success" outline>
              Running
            </Chip>
            <Chip variant="information" icon="maintenance" outline onClick={() => toast.show({ title: 'Service plan', message: 'M-204 is due on Dec 4.' })}>
              Service plan
            </Chip>
            <Chip variant="neutral" disabled onClick={() => undefined}>
              Disabled
            </Chip>
          </DemoRow>
        </Demo>
      </Grid>

      <Grid columns={{ base: 1, lg: 2 }} gap={60}>
        <Demo title="Status label and avatar">
          <DemoRow label="Status">
            <StatusLabel status="success">Running</StatusLabel>
            <StatusLabel status="information">Changeover</StatusLabel>
            <StatusLabel status="caution">Slow cycle</StatusLabel>
            <StatusLabel status="warning">Overheating</StatusLabel>
            <StatusLabel status="danger">Fault</StatusLabel>
            <StatusLabel status="critical" filled>
              Pressure loss
            </StatusLabel>
            <StatusLabel status="neutral">Idle</StatusLabel>
          </DemoRow>
          <DemoRow label="Avatar">
            {(['3xs', '2xs', 'xs', 'sm', 'md', 'lg', 'xl'] as const).map((size) => (
              <Avatar key={size} name="Alex Morgan" size={size} />
            ))}
          </DemoRow>
          <DemoRow label="Initials">
            <Avatar name="Priya Shah" />
            <Avatar name="Tomás Ruiz" />
            <Avatar name="Maintenance team" initials="MT" />
            <Avatar name="Shift B crew" initials="B" />
          </DemoRow>
        </Demo>

        <Demo title="Progress bar" description="The fill carries severity; the track stays neutral.">
          <Stack gap={50}>
            <ProgressBar label="Shift target" value={72} valueText="1,284 of 1,780 units" />
            <ProgressBar label="Line 1 utilization" value={87} valueText status="success" />
            <ProgressBar label="Coolant tank" value={34} valueText status="caution" helperText="Refill before 14:00." />
            <ProgressBar label="Spindle load" value={91} valueText status="warning" />
            <ProgressBar label="Compressor pressure" value={98} valueText status="danger" size="sm" />
            <ProgressBar label="Batch 4711" value={37} valueText status="paused" helperText="Paused by the operator at 10:12." />
          </Stack>
        </Demo>
      </Grid>

      <Grid columns={{ base: 1, lg: 2 }} gap={60}>
        <Demo title="Circular progress" description="For a single job in a small space. lg and xl show the value inside.">
          <DemoRow label="Sizes">
            {circleSizes.map((size) => (
              <ProgressBar key={size} type="circular" size={size} value={64} valueText aria-label={`Batch progress, size ${size}`} />
            ))}
          </DemoRow>
          <div className={styles.circleGrid}>
            {circleStatuses.map((item) => (
              <ProgressBar
                key={item.status}
                type="circular"
                size="lg"
                label={item.label}
                value={item.value}
                valueText
                status={item.status}
                helperText={item.helper}
              />
            ))}
          </div>
        </Demo>

        <Demo title="Key-value list" description="Details of one object. Label left or on top; stripes for long lists.">
          <Grid columns={{ base: 1, md: 2 }} gap={80}>
            <KeyValueList
              labelPosition="left"
              striped
              items={[
                { label: 'Asset', value: 'M-204 Spindle motor' },
                { label: 'Line', value: 'Line 3 · Assembly' },
                { label: 'Rated power', value: '22 kW' },
                { label: 'Last service', value: 'Oct 28', icon: 'maintenance' },
              ]}
            />
            <KeyValueList
              labelPosition="top"
              items={[
                { label: 'Vendor', value: 'Northline Drives' },
                { label: 'Installed', value: 'Mar 2023', icon: 'calendar' },
              ]}
            />
          </Grid>
          <KeyValueList
            layout="grid"
            columns={3}
            items={[
              { label: 'Temperature', value: '73.5 °C' },
              { label: 'Power', value: '18.7 kW' },
              { label: 'Speed', value: '2,950 rpm' },
            ]}
          />
        </Demo>
      </Grid>

      <Demo title="Event list" description="Events with a status edge. The text reads without the color. Select a row.">
        <Grid columns={{ base: 1, lg: 2 }} gap={60}>
          <div>
            <p className={styles.listCaption}>Item height S, outline</p>
            <EventList itemHeight="S" aria-label="Events today, one line each">
              {events.map((event) => (
                <EventListItem
                  key={event.id}
                  status={event.status}
                  selected={selectedEvent === event.id}
                  onClick={() => setSelectedEvent(event.id)}
                >
                  <span className={styles.eventLine}>
                    <span className={styles.eventTitle}>{event.title}</span>
                    <span className={styles.note}>{event.time}</span>
                  </span>
                </EventListItem>
              ))}
            </EventList>
          </div>
          <div>
            <p className={styles.listCaption}>Item height L, filled</p>
            <EventList itemHeight="L" variant="filled" aria-label="Events today, with details">
              {events.slice(0, 3).map((event) => (
                <EventListItem
                  key={event.id}
                  status={event.status}
                  selected={selectedEvent === event.id}
                  onClick={() => setSelectedEvent(event.id)}
                >
                  {/* Spans, as the row is a button; the list stacks them. */}
                  <span className={styles.eventTitle}>{event.title}</span>
                  <span className={styles.note}>
                    {event.where} · {event.time}
                  </span>
                  <span>{event.detail}</span>
                </EventListItem>
              ))}
            </EventList>
          </div>
        </Grid>
      </Demo>

      <Grid columns={{ base: 1, lg: 3 }} gap={60}>
        <Demo title="Spinner">
          <DemoRow>
            {(['xxs', 'sm', 'md', 'lg', 'xxl'] as const).map((size) => (
              <Spinner key={size} size={size} label="Loading" />
            ))}
          </DemoRow>
        </Demo>
        <Demo title="Skeleton" description="For first loads only. A refetch keeps the old content, dimmed.">
          <Stack gap={40}>
            <Stack direction="row" gap={40} align="center">
              <Skeleton shape="circle" width={32} height={32} />
              <Skeleton width="60%" />
            </Stack>
            <Skeleton width="90%" />
            <Skeleton shape="rect" height={56} />
          </Stack>
        </Demo>
        <Demo title="Empty state" description="compact: one row. compactBreak: icon left, text and action stacked.">
          <Stack gap={80}>
            <EmptyState
              layout="compact"
              icon="maintenance"
              title="No open work orders"
              description="New orders show up here."
              action={
                <Button variant="secondary" size="sm" onClick={() => toast.show({ title: 'New work order', message: 'Draft WO-1044 is open.' })}>
                  Create order
                </Button>
              }
            />
            <EmptyState
              layout="compactBreak"
              icon="alarm-bell"
              title="No alarm rules"
              description="Rules raise alarms when a value leaves its range."
              action={
                <Button variant="secondary" size="sm" onClick={() => toast.show({ title: 'New alarm rule', message: 'Pick a signal to watch.' })}>
                  Add rule
                </Button>
              }
            />
          </Stack>
        </Demo>
      </Grid>
      <Card>
        <EmptyState
          icon="sensor"
          title="No devices yet"
          description="Add a device to start collecting values from this line."
          action={
            <Button icon="add" onClick={() => toast.show({ title: 'Add device', message: 'The device wizard opens here.' })}>
              Add device
            </Button>
          }
        />
      </Card>
    </Section>
  );
}
