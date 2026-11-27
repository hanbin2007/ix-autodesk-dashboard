import { useCallback, useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  ApplicationSwitchModal,
  Button,
  DropdownButton,
  Grid,
  IconButton,
  InfoPage,
  Input,
  KeyValueList,
  LoadingModal,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalShell,
  Pane,
  PaneLayout,
  Popover,
  PopoverContent,
  PopoverFooter,
  PopoverHeader,
  Section,
  SegmentedControl,
  StatusLabel,
  Table,
  showMessage,
  showModalLoading,
  useAppShell,
  usePopover,
} from '@ixa/ui';
import type { AppSwitchConfig, MessageResult, PaneVariant, PopoverPlacement, TableColumn } from '@ixa/ui';
import { Demo, DemoRow } from '../Demo';

/* Plant-operations sample content. */

interface Device {
  id: string;
  name: string;
  type: string;
  line: string;
  status: 'success' | 'warning' | 'danger';
  statusText: string;
  value: string;
}

const devices: Device[] = [
  { id: 'm204', name: 'Motor M-204', type: 'Motor', line: 'Line 3', status: 'success', statusText: 'Running', value: '1,480 rpm' },
  { id: 'p101', name: 'Pump P-101', type: 'Pump', line: 'Line 3', status: 'warning', statusText: 'Warning', value: '42.5 m³/h' },
  { id: 'v12', name: 'Valve V-12', type: 'Valve', line: 'Line 3', status: 'success', statusText: 'Running', value: '35 %' },
  { id: 'c7', name: 'Compressor C-7', type: 'Compressor', line: 'Line 2', status: 'danger', statusText: 'Fault', value: '5.2 bar' },
  { id: 's33', name: 'Sensor S-33', type: 'Sensor', line: 'Line 2', status: 'success', statusText: 'Running', value: '73.5 °C' },
];

const columns: TableColumn<Device>[] = [
  { key: 'name', header: 'Device', render: (row) => row.name },
  { key: 'type', header: 'Type', render: (row) => row.type },
  { key: 'line', header: 'Line', render: (row) => row.line },
  {
    key: 'status',
    header: 'Status',
    render: (row) => (
      <StatusLabel status={row.status} size="sm">
        {row.statusText}
      </StatusLabel>
    ),
  },
  { key: 'value', header: 'Last value', numeric: true, render: (row) => row.value },
];

const hierarchy = ['Plant Erlangen', 'Hall A', 'Line 2', 'Line 3', 'Packaging'];

const appSwitch: AppSwitchConfig = {
  currentAppId: 'ops',
  apps: [
    {
      id: 'ops',
      name: 'Plant operations',
      description: 'Lines, alarms and KPIs',
      icon: 'plant',
      url: '/',
      target: '_self',
    },
    {
      id: 'energy',
      name: 'Energy manager',
      description: 'Consumption per site and shift',
      icon: 'electrical-energy',
      url: 'https://example.com/energy',
    },
    {
      id: 'maintenance',
      name: 'Maintenance planner',
      description: 'Orders, spare parts and schedules',
      icon: 'maintenance',
      url: 'https://example.com/maintenance',
    },
    {
      id: 'quality',
      name: 'Quality insights',
      description: 'Inspections and scrap rate',
      icon: 'shield-check',
      url: 'https://example.com/quality',
    },
  ],
};

const frame: CSSProperties = {
  border: 'var(--si-sys-sizing-border-width-default) solid var(--si-sys-color-border-4)',
  borderRadius: 'var(--si-sys-sizing-border-radius-sm)',
  overflow: 'hidden',
  background: 'var(--si-sys-color-background-1)',
};

const muted: CSSProperties = { margin: 0, color: 'var(--si-sys-color-text-secondary)' };

/** A Cancel button inside a popover that closes it. */
function PopoverCancel() {
  const popover = usePopover();
  return (
    <Button variant="secondary" onClick={() => popover?.close()}>
      Cancel
    </Button>
  );
}

export function OverlaySection() {
  const [placement, setPlacement] = useState<PopoverPlacement>('bottom');
  // On phones two inline panes would leave the table no room: start floating and closed there.
  const narrow = useAppShell().breakpoint === 'sm';
  const [paneVariant, setPaneVariant] = useState<PaneVariant>(narrow ? 'floating' : 'inline');
  const [hierarchyOpen, setHierarchyOpen] = useState(!narrow);
  const [detailsOpen, setDetailsOpen] = useState(!narrow);
  const [selected, setSelected] = useState<Device>(devices[0]!);
  const [eventsOpen, setEventsOpen] = useState(false);
  const [shellOpen, setShellOpen] = useState(false);
  const [loadingOpen, setLoadingOpen] = useState(false);
  const [answer, setAnswer] = useState<string>('No answer yet.');
  const [switchOpen, setSwitchOpen] = useState(false);
  const [lastAction, setLastAction] = useState('None yet.');

  const closeLoading = useCallback(() => setLoadingOpen(false), []);

  const describe = (result: MessageResult) =>
    setAnswer(result.type === 'close' ? `Confirmed (${result.actionId}).` : 'Cancelled.');

  const runExport = () => {
    const loading = showModalLoading('Exporting 1,240 events');
    window.setTimeout(() => loading.update('Writing file, 60 %'), 900);
    window.setTimeout(() => loading.finish('Export ready', 600), 1800);
  };

  return (
    <Section
      title="Overlays, panes and application parts"
      description="Popovers, collapsible panes, composed modals, info pages and the parts of the application frame."
    >
      <Grid columns={{ base: 1 }} gap={60}>
        <Demo
          title="Pane layout"
          description="Inline panes around the content, as on the Assets page: Hierarchy on the left (240 px), Details on the right (320 px). Collapse a pane to a 40 px strip with its icon and the heading turned sideways."
        >
          <DemoRow label="Variant">
            <SegmentedControl
              aria-label="Pane variant"
              size="sm"
              options={[
                { value: 'inline', label: 'Inline' },
                { value: 'floating', label: 'Floating' },
              ]}
              value={paneVariant}
              onChange={setPaneVariant}
            />
          </DemoRow>
          <div style={{ ...frame, height: 520 }}>
            <PaneLayout
              variant={paneVariant}
              left={
                <Pane
                  heading="Hierarchy"
                  icon="tree"
                  size="240px"
                  expanded={hierarchyOpen}
                  onExpandedChange={setHierarchyOpen}
                >
                  <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 4 }}>
                    {hierarchy.map((node, index) => (
                      <li
                        key={node}
                        className="typography-body"
                        style={{ paddingLeft: Math.min(index, 2) * 16, minHeight: 32, display: 'flex', alignItems: 'center' }}
                      >
                        {node}
                      </li>
                    ))}
                  </ul>
                </Pane>
              }
              right={
                <Pane
                  heading="Details"
                  icon="info"
                  size="320px"
                  expanded={detailsOpen}
                  onExpandedChange={setDetailsOpen}
                >
                  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 16 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <span className="typography-h4">{selected.name}</span>
                      <StatusLabel status={selected.status} size="sm">
                        {selected.statusText}
                      </StatusLabel>
                    </div>
                    <KeyValueList
                      striped
                      labelPosition="left"
                      items={[
                        { label: 'Type', value: selected.type },
                        { label: 'Line', value: selected.line },
                        { label: 'Last value', value: selected.value },
                        { label: 'Firmware', value: 'V3.2.1' },
                      ]}
                    />
                    <Button variant="secondary" icon="maintenance">
                      Plan maintenance
                    </Button>
                  </div>
                </Pane>
              }
            >
              <div style={{ padding: '16px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
                <p className="typography-body-sm" style={muted}>
                  Choose a device to see its details.
                </p>
                <Table
                  caption="Devices on Line 2 and Line 3"
                  columns={columns}
                  rows={devices}
                  rowKey={(row) => row.id}
                  activeRowKey={selected.id}
                  onRowClick={(row) => {
                    setSelected(row);
                    setDetailsOpen(true);
                  }}
                />
              </div>
            </PaneLayout>
          </div>
        </Demo>

        <Demo
          title="Pane on the top and bottom"
          description="A full-horizontal layout with a floating events pane at the bottom and an inline toolbar pane at the top. Click the content to close the floating pane."
        >
          <div style={{ ...frame, height: 360 }}>
            <PaneLayout
              layout="full-horizontal"
              top={
                <Pane heading="Filters" icon="filter" size="240px" header={<IconButton icon="clear-filter" label="Clear filters" variant="subtle-tertiary" />}>
                  <Input aria-label="Search devices" placeholder="Search devices" />
                </Pane>
              }
              bottom={
                <Pane
                  variant="floating"
                  heading="Events"
                  icon="info-feed"
                  size="50%"
                  expanded={eventsOpen}
                  onExpandedChange={setEventsOpen}
                >
                  <ul style={{ margin: 0, paddingLeft: 16 }} className="typography-body">
                    <li>14:32 Compressor C-7 stopped with fault 2117.</li>
                    <li>14:05 Pump P-101 flow below 45 m³/h.</li>
                    <li>13:40 Shift B started on Line 3.</li>
                  </ul>
                </Pane>
              }
            >
              <div style={{ padding: 24 }}>
                <p className="typography-body" style={{ margin: 0 }}>
                  Line 3 runs at 94 % of its target output.
                </p>
              </div>
            </PaneLayout>
          </div>
        </Demo>

        <Demo
          title="Popover"
          description="A panel anchored to a trigger, with a header, content and footer. It opens on click or on hover, can point at the trigger with a spike and closes on Escape."
        >
          <DemoRow label="Placement">
            <SegmentedControl
              aria-label="Popover placement"
              size="sm"
              options={[
                { value: 'top', label: 'Top' },
                { value: 'bottom', label: 'Bottom' },
                { value: 'left', label: 'Left' },
                { value: 'right', label: 'Right' },
              ]}
              value={placement}
              onChange={setPlacement}
            />
          </DemoRow>
          <DemoRow label="Examples">
            <Popover
              placement={placement}
              hasSpike
              trigger={(props) => (
                <Button variant="secondary" icon="info" {...props}>
                  Pump P-101
                </Button>
              )}
            >
              <PopoverHeader icon="warning" iconColor="--si-sys-color-text-warning">
                Flow below limit
              </PopoverHeader>
              <PopoverContent>
                Pump P-101 delivers 42.5 m³/h, below the limit of 45 m³/h since 14:05.
              </PopoverContent>
              <PopoverFooter start={<span className="typography-body-sm" style={muted}>Line 3</span>}>
                <PopoverCancel />
                <Button>Acknowledge</Button>
              </PopoverFooter>
            </Popover>
            <Popover
              placement={placement}
              triggerMode="hover"
              aria-label="Shift C"
              trigger={(props) => (
                <Button variant="tertiary" {...props}>
                  Shift C (hover)
                </Button>
              )}
            >
              <PopoverContent>Shift C starts at 22:00 with 14 operators.</PopoverContent>
            </Popover>
            <Popover
              placement={placement}
              closeOnClickOutside
              trigger={(props) => (
                <Button variant="subtle-primary" icon="filter" {...props}>
                  Quick filter
                </Button>
              )}
            >
              <PopoverHeader>Filter devices</PopoverHeader>
              <PopoverContent>
                <Input aria-label="Device name" placeholder="Device name" />
              </PopoverContent>
              <PopoverFooter alignment="vertical">
                <Button>Apply filter</Button>
              </PopoverFooter>
            </Popover>
          </DemoRow>
        </Demo>

        <Demo
          title="Modal parts and messages"
          description="Compose a modal from its header, content and footer, ask for a decision with a message, or show progress with a loading modal."
        >
          <DemoRow label="Compose">
            <Button variant="secondary" onClick={() => setShellOpen(true)}>
              Acknowledge alarm
            </Button>
            <Button variant="secondary" onClick={() => setLoadingOpen(true)}>
              Connect to Line 3
            </Button>
          </DemoRow>
          <DemoRow label="Messages">
            <Button
              variant="secondary"
              onClick={async () =>
                describe(await showMessage.warning('Stop Line 3?', 'Running orders on Line 3 will pause.', 'Stop line', 'Cancel'))
              }
            >
              Warning
            </Button>
            <Button
              variant="secondary"
              onClick={async () =>
                describe(
                  await showMessage.danger('Delete view?', 'The view "Night shift" will be deleted for everyone.', 'Delete', 'Cancel'),
                )
              }
            >
              Danger
            </Button>
            <Button
              variant="secondary"
              onClick={async () =>
                describe(await showMessage.question('Save changes?', 'You changed 3 setpoints on Line 3.', 'Save', 'Discard'))
              }
            >
              Question
            </Button>
            <Button variant="secondary" onClick={runExport}>
              Export events
            </Button>
          </DemoRow>
          <p className="typography-body-sm" style={muted} aria-live="polite">
            Last answer: {answer}
          </p>

          <ModalShell open={shellOpen} size="480" onClose={() => setShellOpen(false)}>
            <ModalHeader icon="alarm" iconColor="--si-sys-color-text-danger">
              Acknowledge alarm
            </ModalHeader>
            <ModalContent>
              <div style={{ display: 'grid', gap: 16 }}>
                <KeyValueList
                  labelPosition="left"
                  items={[
                    { label: 'Device', value: 'Compressor C-7' },
                    { label: 'Fault', value: '2117, pressure loss' },
                    { label: 'Raised', value: '14:32' },
                  ]}
                />
                <Input aria-label="Comment" placeholder="Add a comment" />
              </div>
            </ModalContent>
            <ModalFooter>
              <Button variant="secondary" onClick={() => setShellOpen(false)}>
                Cancel
              </Button>
              <Button onClick={() => setShellOpen(false)}>Acknowledge</Button>
            </ModalFooter>
          </ModalShell>
          {loadingOpen && <ConnectLoading onDone={closeLoading} />}
        </Demo>

        <Demo
          title="Dropdown quick actions"
          description="A row of icon buttons at the top of a dropdown for the most frequent actions."
        >
          <DemoRow>
            <DropdownButton
              variant="subtle-primary"
              icon="context-menu"
              aria-label="Device actions"
              quickActions={[
                { id: 'rename', label: 'Rename', icon: 'pen', onSelect: () => setLastAction('Rename') },
                { id: 'copy', label: 'Duplicate', icon: 'copy', onSelect: () => setLastAction('Duplicate') },
                { id: 'pin', label: 'Pin', icon: 'pin', onSelect: () => setLastAction('Pin') },
              ]}
              items={[
                { id: 'details', label: 'Show details', icon: 'eye', onSelect: () => setLastAction('Show details') },
                { id: 'plan', label: 'Plan maintenance', icon: 'maintenance', onSelect: () => setLastAction('Plan maintenance') },
                { type: 'divider', id: 'd1' },
                { id: 'remove', label: 'Remove from list', icon: 'trashcan', onSelect: () => setLastAction('Remove from list') },
              ]}
            />
            <span className="typography-body-sm" style={muted}>
              Last action: {lastAction}
            </span>
          </DemoRow>
        </Demo>

        <Demo
          title="Application switch"
          description="The modal behind the header's app switch button: one tile per application, the current one selected. Set appSwitch on the AppHeader to use it there."
        >
          <DemoRow>
            <Button variant="secondary" icon="apps" onClick={() => setSwitchOpen(true)}>
              Switch application
            </Button>
          </DemoRow>
          <ApplicationSwitchModal
            open={switchOpen}
            onClose={() => setSwitchOpen(false)}
            config={appSwitch}
            onAppSelect={() => setSwitchOpen(false)}
          />
        </Demo>

        <Demo
          title="Info page"
          description="A full page that explains a state or an error and points to a solution."
        >
          <div style={{ ...frame, minHeight: 420, display: 'flex' }}>
            <InfoPage
              titleText="Line 3 is offline"
              description="The gateway stopped sending data at 14:32. Check the network connection of cabinet K-3, then reconnect."
              icon="warning"
              iconColor="--si-sys-color-background-warning"
              actions={
                <>
                  <Button variant="secondary">View event log</Button>
                  <Button icon="refresh">Reconnect</Button>
                </>
              }
            />
          </div>
        </Demo>
      </Grid>
    </Section>
  );
}

/** A loading modal that steps through its messages, then closes (declarative LoadingModal). */
function ConnectLoading({ onDone }: { onDone: () => void }) {
  const messages = ['Connecting to Line 3', 'Loading 12 devices', 'Connected'];
  const [step, setStep] = useState(0);
  const last = step >= messages.length - 1;
  useEffect(() => {
    const timer = window.setTimeout(() => (last ? onDone() : setStep((current) => current + 1)), last ? 600 : 900);
    return () => window.clearTimeout(timer);
  }, [last, onDone, step]);
  return <LoadingModal open message={messages[step]} />;
}
