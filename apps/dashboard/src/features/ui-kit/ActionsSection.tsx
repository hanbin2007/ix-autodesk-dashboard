import { useState } from 'react';
import {
  Button,
  DropdownButton,
  Grid,
  IconButton,
  LinkButton,
  Menu,
  Section,
  SplitButton,
  Tooltip,
  useToast,
} from '@ixa/ui';
import type { ButtonVariant, IconButtonIconSize, IconName, MenuEntry } from '@ixa/ui';
import { Demo, DemoRow } from './Demo';
import styles from './UiKitPage.module.css';

const variants: ButtonVariant[] = [
  'primary',
  'secondary',
  'tertiary',
  'subtle-primary',
  'subtle-secondary',
  'subtle-tertiary',
  'danger-primary',
  'danger-secondary',
  'danger-tertiary',
];

const variantLabel: Record<ButtonVariant, string> = {
  primary: 'Confirm',
  secondary: 'Cancel',
  tertiary: 'View details',
  'subtle-primary': 'Apply',
  'subtle-secondary': 'Reset',
  'subtle-tertiary': 'Advanced',
  'danger-primary': 'Delete',
  'danger-secondary': 'Remove',
  'danger-tertiary': 'Discard',
};

/** One real action per variant, so the icon button row reads like a toolbar. */
const iconVariants: Array<{ variant: ButtonVariant; icon: IconName; label: string }> = [
  { variant: 'primary', icon: 'add', label: 'Add device' },
  { variant: 'secondary', icon: 'pen', label: 'Edit limits' },
  { variant: 'tertiary', icon: 'refresh', label: 'Refresh values' },
  { variant: 'subtle-primary', icon: 'play', label: 'Start line' },
  { variant: 'subtle-secondary', icon: 'pause', label: 'Pause line' },
  { variant: 'subtle-tertiary', icon: 'cogwheel', label: 'Line settings' },
  { variant: 'danger-primary', icon: 'stop', label: 'Stop line' },
  { variant: 'danger-secondary', icon: 'trashcan', label: 'Delete device' },
  { variant: 'danger-tertiary', icon: 'close', label: 'Discard changes' },
];

const iconSizes: IconButtonIconSize[] = ['12', '16', '20', '24'];

/** A small CSV as a data URL, so the file link downloads without a server. */
const shiftReport = `data:text/csv;charset=utf-8,${encodeURIComponent(
  'Hour,Line 3 output (units)\r\n06:00,96\r\n07:00,101\r\n08:00,99\r\n09:00,108\r\n',
)}`;

type SortKey = 'severity' | 'time' | 'asset';
const sortLabels: Record<SortKey, string> = { severity: 'Severity', time: 'Time', asset: 'Asset' };
const refreshRates = ['10 s', '30 s', '1 min'] as const;

export function ActionsSection() {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [live, setLive] = useState(true);
  const [onlyAlarms, setOnlyAlarms] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [view, setView] = useState<'list' | 'tiles'>('list');
  const [unit, setUnit] = useState<'kW' | 'MW'>('kW');
  const [sort, setSort] = useState<SortKey>('severity');
  const [showAcknowledged, setShowAcknowledged] = useState(false);
  const [showInformation, setShowInformation] = useState(true);
  const [refresh, setRefresh] = useState<(typeof refreshRates)[number]>('30 s');

  const ran = (title: string, message?: string) => toast.show({ title, message });

  const save = () => {
    setSaving(true);
    window.setTimeout(() => {
      setSaving(false);
      toast.show({ title: 'Saved', message: 'Line 3 setpoints are updated.', type: 'success' });
    }, 1500);
  };

  const rowActions: MenuEntry[] = [
    { type: 'header', id: 'h', label: 'Motor M-204' },
    { id: 'open', label: 'Open details', icon: 'open-external', onSelect: () => ran('Opened M-204') },
    { id: 'wo', label: 'Create work order…', icon: 'maintenance', hint: 'W', onSelect: () => ran('Work order started', 'Draft WO-1044 for M-204.') },
    { id: 'export', label: 'Export as CSV', icon: 'download', description: 'Last 24 h of values', onSelect: () => ran('Export started', 'M-204, last 24 h.') },
    { id: 'disabled', label: 'Calibrate', icon: 'gauge', disabled: true },
    { type: 'divider', id: 'd' },
    {
      id: 'remove',
      label: 'Remove from line',
      icon: 'trashcan',
      danger: true,
      onSelect: () => toast.show({ title: 'Removed', message: 'M-204 left Line 3.', type: 'warning' }),
    },
  ];

  const viewOptions: MenuEntry[] = [
    { type: 'header', id: 'sort', label: 'Sort by' },
    ...(Object.keys(sortLabels) as SortKey[]).map((key) => ({
      id: `sort-${key}`,
      label: sortLabels[key],
      selection: 'radio' as const,
      checked: sort === key,
      onSelect: () => setSort(key),
    })),
    { type: 'divider', id: 'd' },
    { type: 'header', id: 'show', label: 'Show' },
    {
      id: 'acknowledged',
      label: 'Acknowledged alarms',
      selection: 'checkbox',
      checked: showAcknowledged,
      onSelect: () => setShowAcknowledged(!showAcknowledged),
    },
    {
      id: 'information',
      label: 'Information events',
      selection: 'checkbox',
      checked: showInformation,
      onSelect: () => setShowInformation(!showInformation),
    },
  ];

  return (
    <Section title="Actions" description="One primary action per view. Use menus instead of many standalone buttons.">
      <Demo title="Button" description="Primary, secondary and tertiary, with subtle and danger forms.">
        <DemoRow label="Variants">
          {variants.map((variant) => (
            <Button key={variant} variant={variant} onClick={() => ran(variantLabel[variant], `variant="${variant}"`)}>
              {variantLabel[variant]}
            </Button>
          ))}
        </DemoRow>
        <DemoRow label="Sizes">
          {(['sm', 'md', 'lg'] as const).map((size) => (
            <Button key={size} size={size} variant="secondary" onClick={() => ran('Button size', `size="${size}"`)}>
              {size === 'sm' ? 'Small' : size === 'md' ? 'Medium' : 'Large'}
            </Button>
          ))}
        </DemoRow>
        <DemoRow label="With icon">
          <Button icon="add" onClick={() => ran('Add device', 'The device wizard opens here.')}>
            Add device
          </Button>
          <Button variant="secondary" icon="download" onClick={() => ran('Export started', 'Line 3, last 24 h.')}>
            Export as CSV
          </Button>
          <Button variant="tertiary" iconRight="arrow-right" onClick={() => ran('Next step', 'Step 2 of 3: choose the line.')}>
            Next
          </Button>
          <Button variant="secondary" icon="refresh" aria-label="Refresh" onClick={() => ran('Values refreshed')} />
        </DemoRow>
        <DemoRow label="Pressed">
          <Button variant="secondary" icon="live-feed" pressed={live} onClick={() => setLive(!live)}>
            Live values
          </Button>
          <Button variant="tertiary" icon="filter" pressed={onlyAlarms} onClick={() => setOnlyAlarms(!onlyAlarms)}>
            Only alarms
          </Button>
          <span className={styles.note}>
            {live ? 'Updating every 30 s' : 'Paused'} · {onlyAlarms ? 'alarms only' : 'all events'}
          </span>
        </DemoRow>
        <DemoRow label="States">
          <Button loading={saving} onClick={save}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
          <Button disabled>Disabled</Button>
          <Button variant="secondary" disabled>
            Disabled
          </Button>
          <Button variant="danger-primary" disabled>
            Delete
          </Button>
        </DemoRow>
      </Demo>

      <Grid columns={{ base: 1, lg: 2 }} gap={60}>
        <Demo title="Link button" description="A link that says where it goes: a page, another site, a file or an action.">
          <DemoRow label="Types">
            <LinkButton href="/alarms" icon="internal">
              Open alarm list
            </LinkButton>
            <LinkButton href="https://ix.siemens.io" icon="external">
              iX design system
            </LinkButton>
            <LinkButton href={shiftReport} download="line-3-output.csv" target="_self" icon="file">
              Line 3 output (CSV)
            </LinkButton>
            <LinkButton
              href="/alarms"
              icon="action"
              onClick={(event) => {
                event.preventDefault();
                toast.show({ title: 'Alarms acknowledged', message: '4 alarms on Line 3.', type: 'success' });
              }}
            >
              Acknowledge all
            </LinkButton>
          </DemoRow>
          <DemoRow label="Icon at end">
            <LinkButton href="/maintenance" icon="internal" iconPosition="end">
              Maintenance plan
            </LinkButton>
            <LinkButton href="/energy">Energy report</LinkButton>
            <LinkButton href="/settings" icon="internal" disabled>
              Export settings
            </LinkButton>
          </DemoRow>
        </Demo>

        <Demo title="Icon button" description="Always named; the name shows as a tooltip.">
          <DemoRow label="Variants">
            {iconVariants.map(({ variant, icon, label }) => (
              <IconButton key={variant} icon={icon} label={label} variant={variant} onClick={() => ran(label, `variant="${variant}"`)} />
            ))}
          </DemoRow>
          <DemoRow label="Sizes">
            {iconSizes.map((size) => (
              <IconButton
                key={size}
                icon="search"
                label={`Search, size ${size}`}
                size={size}
                variant="secondary"
                onClick={() => ran('Search', `size="${size}"`)}
              />
            ))}
            <IconButton icon="notification" label="Notifications" oval variant="secondary" onClick={() => ran('Notifications', '3 new since 10:00.')} />
            <IconButton
              icon="warning"
              label="Open warnings"
              iconColor="--si-sys-color-text-warning"
              onClick={() => ran('Warnings', 'Spindle M-204 · Above 65 °C.')}
            />
          </DemoRow>
          <DemoRow label="Toggle">
            <IconButton
              icon="pin"
              label={pinned ? 'Unpin card' : 'Pin card'}
              pressed={pinned}
              onClick={() => setPinned(!pinned)}
            />
            <IconButton icon="list" label="List view" pressed={view === 'list'} onClick={() => setView('list')} />
            <IconButton icon="tiles" label="Tile view" pressed={view === 'tiles'} onClick={() => setView('tiles')} />
            <IconButton icon="trashcan" label="Delete" disabled />
            <IconButton icon="refresh" label="Refreshing" loading />
          </DemoRow>
        </Demo>
      </Grid>

      <Grid columns={{ base: 1, lg: 2 }} gap={60}>
        <Demo title="Menu and dropdown button" description="Arrow keys move, Enter runs, Escape closes.">
          <DemoRow label="Dropdown">
            <DropdownButton
              variant="secondary"
              icon="export"
              suppressChecked
              items={[
                { id: 'csv', label: 'CSV', icon: 'xls-document', onSelect: () => toast.show({ title: 'Exported as CSV', type: 'success' }) },
                { id: 'pdf', label: 'PDF report', icon: 'pdf-document', onSelect: () => toast.show({ title: 'Exported as PDF', type: 'success' }) },
              ]}
            >
              Export
            </DropdownButton>
            <DropdownButton
              variant="primary"
              suppressChecked
              items={[
                { id: 'wo', label: 'Work order', icon: 'maintenance', onSelect: () => ran('New work order') },
                { id: 'alarm', label: 'Alarm rule', icon: 'alarm-bell', onSelect: () => ran('New alarm rule') },
                { id: 'device', label: 'Device', icon: 'sensor', onSelect: () => ran('New device') },
              ]}
            >
              Create
            </DropdownButton>
          </DemoRow>
          <DemoRow label="Icon only">
            <DropdownButton
              icon="cogwheel"
              variant="tertiary"
              aria-label="Line 3 settings"
              suppressChecked
              items={[
                { id: 'limits', label: 'Edit limits…', icon: 'pen', onSelect: () => ran('Edit limits', 'Line 3') },
                { id: 'calendar', label: 'Shift calendar', icon: 'calendar', onSelect: () => ran('Shift calendar', 'Line 3') },
              ]}
            />
            <DropdownButton
              icon="download"
              variant="secondary"
              aria-label="Download"
              suppressChecked
              items={[
                { id: 'day', label: 'Today', onSelect: () => ran('Download started', 'Values for today.') },
                { id: 'week', label: 'This week', onSelect: () => ran('Download started', 'Values for this week.') },
              ]}
            />
          </DemoRow>
          <DemoRow label="Choices">
            <Menu
              aria-label="Alarm list options"
              items={viewOptions}
              trigger={(props) => (
                <Button variant="secondary" icon="sort" iconRight="chevron-down-small" {...props}>
                  Sort: {sortLabels[sort]}
                </Button>
              )}
            />
            <Menu
              aria-label="Power unit"
              items={[
                { id: 'kw', label: 'kW', selection: 'radio', checked: unit === 'kW', onSelect: () => setUnit('kW') },
                { id: 'mw', label: 'MW', selection: 'radio', checked: unit === 'MW', onSelect: () => setUnit('MW') },
              ]}
              trigger={(props) => (
                <Button variant="subtle-secondary" iconRight="chevron-down-small" {...props}>
                  Unit: {unit}
                </Button>
              )}
            />
          </DemoRow>
          <p className={styles.note}>
            Sorted by {sortLabels[sort].toLowerCase()} · acknowledged alarms {showAcknowledged ? 'shown' : 'hidden'} ·
            information events {showInformation ? 'shown' : 'hidden'}
          </p>
          <DemoRow label="Row actions">
            <Menu
              aria-label="Actions for M-204"
              suppressChecked
              items={rowActions}
              trigger={(props) => <IconButton icon="context-menu" label="Actions for M-204" {...props} />}
            />
          </DemoRow>
        </Demo>

        <Demo title="Split button and tooltip" description="A main action with related ones beside it; hints on hover and focus.">
          <DemoRow label="Split">
            <SplitButton
              icon="disk"
              splitLabel="More save options"
              onClick={() => toast.show({ title: 'Saved', message: 'Recipe R-17 is saved.', type: 'success' })}
              items={[
                { id: 'copy', label: 'Save as copy', icon: 'copy', onSelect: () => ran('Saved as copy', 'Recipe R-17 (2).') },
                { id: 'template', label: 'Save as template', icon: 'document', onSelect: () => ran('Saved as template') },
              ]}
            >
              Save recipe
            </SplitButton>
            <SplitButton
              variant="secondary"
              icon="play"
              splitLabel="More start options"
              onClick={() => ran('Line 3 starting', 'Ramp-up takes about 2 min.')}
              items={[
                { id: 'setup', label: 'Start in setup mode', onSelect: () => ran('Setup mode', 'Line 3 runs at 20 % speed.') },
                { id: 'schedule', label: 'Schedule start…', icon: 'calendar', onSelect: () => ran('Schedule start') },
              ]}
            >
              Start line
            </SplitButton>
            <SplitButton
              variant="tertiary"
              icon="refresh"
              aria-label="Refresh now"
              splitIcon="chevron-down-small"
              splitLabel="Refresh interval"
              onClick={() => ran('Values refreshed')}
              items={refreshRates.map((rate) => ({
                id: rate,
                label: `Every ${rate}`,
                selection: 'radio' as const,
                checked: refresh === rate,
                onSelect: () => setRefresh(rate),
              }))}
            />
            <span className={styles.note}>Auto refresh every {refresh}</span>
          </DemoRow>
          <DemoRow label="Tooltip">
            <Tooltip content="Values refresh every 30 s">
              <Button variant="tertiary" icon="info">
                Refresh rate
              </Button>
            </Tooltip>
            <Tooltip content="Opens below" placement="bottom">
              <Button variant="tertiary">Bottom tooltip</Button>
            </Tooltip>
            <Tooltip title="Spindle M-204" titleIcon="thermometer" content="73.5 °C since 10:31, 8.5 °C above the limit.">
              <Button variant="tertiary" icon="warning">
                Overheating
              </Button>
            </Tooltip>
          </DemoRow>
        </Demo>
      </Grid>
    </Section>
  );
}
