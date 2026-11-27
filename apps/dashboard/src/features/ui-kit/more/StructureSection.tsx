import { useMemo, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import {
  ActionCard,
  Breadcrumb,
  Card,
  CardContent,
  CardHeader,
  CardList,
  FlipTile,
  FlipTileContent,
  Grid,
  Group,
  GroupContextMenu,
  GroupItem,
  Icon,
  IconButton,
  List,
  ListItem,
  ListItemSeparator,
  PushCard,
  Section,
  Tile,
  Tree,
  WorkflowStep,
  WorkflowSteps,
} from '@ixa/ui';
import type { BreadcrumbItem, IconName, TreeModel, TreeNode } from '@ixa/ui';
import { Demo, DemoRow } from '../Demo';

/* ---------------------------------------------------------------------------------------------
 * Sample data: the Erlangen plant from the iX reference dashboard.
 * ------------------------------------------------------------------------------------------- */

const TYPES: Record<string, string> = {
  M: 'Motor',
  D: 'Drive',
  PLC: 'Controller',
  P: 'Pump',
  T: 'Sensor',
  C: 'Conveyor',
  R: 'Robot',
  V: 'Valve',
  Q: 'Camera',
};

const LINES: Array<{ id: string; name: string; devices: string[] }> = [
  { id: 'L1', name: 'Line 1', devices: ['M-104', 'D-112', 'PLC-01', 'P-110', 'T-115', 'C-102', 'R-101', 'V-118', 'Q-121'] },
  { id: 'L2', name: 'Line 2', devices: ['M-155', 'D-07', 'PLC-07', 'P-210', 'T-215', 'C-202', 'R-207', 'V-218', 'Q-221'] },
  { id: 'L3', name: 'Line 3', devices: ['M-204', 'D-12', 'PLC-09', 'P-310', 'T-305', 'C-302', 'R-307', 'V-318', 'Q-321'] },
  { id: 'L4', name: 'Line 4', devices: ['M-401', 'D-41', 'PLC-11', 'P-410', 'T-415', 'C-402', 'R-407', 'V-418', 'Q-421'] },
];

const deviceName = (id: string) => `${TYPES[id.split('-')[0]]} ${id}`;

/** iX's flat tree model, built exactly as the reference dashboard does. */
const assetModel: TreeModel<{ name: string }> = (() => {
  const model: TreeModel<{ name: string }> = {
    root: { id: 'root', data: { name: '' }, hasChildren: true, children: ['erl'] },
    erl: { id: 'erl', data: { name: 'Erlangen plant' }, hasChildren: true, children: LINES.map((line) => line.id) },
  };
  for (const line of LINES) {
    model[line.id] = { id: line.id, data: { name: line.name }, hasChildren: true, children: line.devices };
    for (const device of line.devices) {
      model[device] = { id: device, data: { name: deviceName(device) }, hasChildren: false, children: [] };
    }
  }
  return model;
})();

const SIGNALS: Record<string, Array<{ text: string; value: string; icon: IconName }>> = {
  'M-204': [
    { text: 'Speed', value: '1,480 rpm', icon: 'gauge' },
    { text: 'Current', value: '18.2 A', icon: 'electrical-energy' },
    { text: 'Bearing temperature', value: '61 °C', icon: 'thermometer' },
  ],
  'T-305': [
    { text: 'Inlet temperature', value: '68 °C', icon: 'thermometer' },
    { text: 'Signal quality', value: '98 %', icon: 'sensor' },
  ],
  'P-310': [
    { text: 'Pressure', value: '4.2 bar', icon: 'gauge' },
    { text: 'Flow', value: '12.4 m³/h', icon: 'trend' },
    { text: 'Filter pressure drop', value: '0.6 bar', icon: 'warning-rhomb' },
  ],
};

/** A large plant for the windowed tree: 6 halls, 48 lines, 1,920 sensors. */
function buildLargePlant(): { nodes: TreeNode<{ value: string }>[]; count: number } {
  let count = 0;
  const nodes = Array.from({ length: 6 }, (_, h) => {
    count++;
    return {
      id: `h${h + 1}`,
      label: `Hall ${h + 1}`,
      icon: 'building1' as IconName,
      children: Array.from({ length: 8 }, (_, l) => {
        count++;
        const line = h * 8 + l + 1;
        return {
          id: `h${h + 1}-l${line}`,
          label: `Line ${line}`,
          icon: 'plant' as IconName,
          children: Array.from({ length: 40 }, (_, s) => {
            count++;
            const temperature = 40 + ((line * 37 + s * 11) % 380) / 10;
            return {
              id: `h${h + 1}-l${line}-s${s + 1}`,
              label: `Sensor T-${line}${String(s + 1).padStart(2, '0')}`,
              icon: 'thermometer' as IconName,
              data: { value: `${temperature.toFixed(1)} °C` },
            };
          }),
        };
      }),
    };
  });
  return { nodes, count };
}

/* ---------------------------------------------------------------------------------------------
 * Small layout helpers (inline: this section is one file).
 * ------------------------------------------------------------------------------------------- */

const stack = (gap: string): CSSProperties => ({ display: 'flex', flexDirection: 'column', gap, minWidth: 0 });
const muted: CSSProperties = { color: 'var(--si-sys-color-text-secondary)' };

/** An inline pane like iX ix-pane variant="inline": background-0 with a heading row. */
function Pane({ heading, icon, width, children }: { heading: string; icon: IconName; width: string; children: ReactNode }) {
  return (
    <section
      aria-label={heading}
      style={{
        ...stack('var(--si-sys-sizing-spacing-y-40)'),
        flex: `0 1 ${width}`,
        background: 'var(--si-sys-color-background-0)',
        border: 'var(--si-sys-sizing-border-width-default) solid var(--si-sys-color-border-4)',
        borderRadius: 'var(--si-sys-sizing-border-radius-sm)',
        padding: 'var(--si-sys-sizing-spacing-y-40) 0',
      }}
    >
      <div
        className="typography-body-lg-sbold"
        style={{ display: 'flex', alignItems: 'center', gap: 'var(--si-sys-sizing-spacing-x-40)', padding: '0 var(--si-sys-sizing-spacing-x-60)', minHeight: 'var(--si-sys-sizing-size-80)' }}
      >
        <Icon name={icon} size="md" />
        {heading}
      </div>
      {children}
    </section>
  );
}

/* ---------------------------------------------------------------------------------------------
 * Demos
 * ------------------------------------------------------------------------------------------- */

/** The Assets page panes of the iX reference: hierarchy tree, signals group, documents list. */
function AssetPanes() {
  const [selected, setSelected] = useState<string | null>('erl');
  const [device, setDevice] = useState('M-204');
  const signals = SIGNALS[device] ?? [
    { text: 'Last value', value: 'See trend', icon: 'trend' as IconName },
    { text: 'Running hours', value: '4,812 h', icon: 'clock' as IconName },
  ];
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--si-sys-sizing-spacing-x-60)', alignItems: 'flex-start' }}>
      <Pane heading="Hierarchy" icon="tree" width="240px">
        <Tree
          model={assetModel}
          aria-label="Plant hierarchy"
          toggleOnItemClick
          defaultExpandedIds={['erl']}
          selectedId={selected}
          onSelectedChange={setSelected}
          onNodeClick={(id) => {
            if (assetModel[id] && !assetModel[id].hasChildren) setDevice(id);
          }}
          style={{ height: 360 }}
        />
      </Pane>
      <Pane heading="Details" icon="info" width="320px">
        <div style={{ ...stack('var(--si-sys-sizing-spacing-y-60)'), padding: '0 var(--si-sys-sizing-spacing-x-60)' }}>
          <h4 className="typography-h4" style={{ margin: 0 }}>
            {deviceName(device)}
          </h4>
          <Group header="Signals" subHeader={`${signals.length} signals`} defaultExpanded suppressHeaderSelection fill>
            <GroupContextMenu
              label="Signal actions"
              items={[
                { id: 'add', label: 'Add signal', icon: 'add' },
                { id: 'export', label: 'Export signals', icon: 'export' },
              ]}
            />
            {signals.map((signal) => (
              <GroupItem key={signal.text} icon={signal.icon} text={signal.text} secondaryText={signal.value} />
            ))}
          </Group>
          <div style={stack('var(--si-sys-sizing-spacing-y-20)')}>
            <span className="typography-body-sbold">Documents</span>
            <List variant="ghost" itemGap="none" aria-label="Documents">
              <ListItem
                label="Operating manual"
                description="PDF · 2.4 MB"
                icon="pdf-document"
                action={<IconButton icon="download" variant="subtle-tertiary" size="16" label="Download operating manual" />}
              />
              <ListItem
                label="Wiring diagram"
                description="PDF · 860 KB"
                icon="pdf-document"
                action={<IconButton icon="download" variant="subtle-tertiary" size="16" label="Download wiring diagram" />}
              />
              <ListItemSeparator />
              <ListItem
                label="Service log"
                description="Updated 2026/09/14"
                icon="history"
                action={<IconButton icon="eye" variant="subtle-tertiary" size="16" label="Open service log" />}
              />
            </List>
          </div>
        </div>
      </Pane>
    </div>
  );
}

function LargeTree() {
  const { nodes, count } = useMemo(buildLargePlant, []);
  const [selected, setSelected] = useState<string | null>('h1-l1-s1');
  const selectedLabel = useMemo(() => {
    for (const hall of nodes)
      for (const line of hall.children ?? [])
        for (const sensor of line.children ?? []) if (sensor.id === selected) return sensor.label;
    return null;
  }, [nodes, selected]);
  return (
    <div style={stack('var(--si-sys-sizing-spacing-y-40)')}>
      <span className="typography-body-sm" style={muted}>
        {count.toLocaleString('en-US')} nodes. Only the rows in view are rendered. Try the arrow keys, Home, End and typing a name.
      </span>
      <div style={{ height: 320, border: 'var(--si-sys-sizing-border-width-default) solid var(--si-sys-color-border-4)' }}>
        <Tree
          items={nodes}
          aria-label="Sensors by hall and line"
          defaultExpandedIds={['h1', 'h1-l1']}
          selectedId={selected}
          onSelectedChange={setSelected}
          renderItem={(node) => (
            <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--si-sys-sizing-spacing-x-40)', flex: 1, minWidth: 0 }}>
              {node.icon && <Icon name={node.icon} size="sm" />}
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{node.label}</span>
              {node.data && (
                <span className="typography-body-sm" style={{ ...muted, marginLeft: 'auto' }}>
                  {node.data.value}
                </span>
              )}
            </span>
          )}
        />
      </div>
      <span className="typography-body-sm" style={muted}>
        Selected: {selectedLabel ?? 'a hall or a line'}
      </span>
    </div>
  );
}

function AlarmGroup() {
  const [index, setIndex] = useState<number | null>(0);
  const [selected, setSelected] = useState(false);
  const alarms = [
    { icon: 'warning-octagon' as IconName, text: 'Air compressor', value: 'Pressure loss' },
    { icon: 'alarm' as IconName, text: 'Weld cell B', value: 'Fault 2117' },
    { icon: 'warning' as IconName, text: 'Spindle M-204', value: '73.5 °C' },
    { icon: 'warning-rhomb' as IconName, text: 'Transfer robot', value: 'Slow cycle' },
  ];
  return (
    <div style={stack('var(--si-sys-sizing-spacing-y-40)')}>
      <div style={{ background: 'var(--si-sys-color-background-0)', padding: 'var(--si-sys-sizing-spacing-y-40)' }}>
        <Group
          header="Line 3"
          subHeader={`${alarms.length} open alarms`}
          defaultExpanded
          selected={selected}
          onSelectedChange={setSelected}
          index={index}
          onIndexChange={setIndex}
          contextMenu={[
            { id: 'ack', label: 'Acknowledge all', icon: 'single-check' },
            { id: 'export', label: 'Export alarms', icon: 'export' },
          ]}
          contextMenuLabel="Alarm actions"
          footer={<span className="typography-body-sm" style={muted}>Updated 10:42</span>}
        >
          {alarms.map((alarm) => (
            <GroupItem key={alarm.text} icon={alarm.icon} text={alarm.text} secondaryText={alarm.value} />
          ))}
        </Group>
      </div>
      <span className="typography-body-sm" style={muted}>
        {selected ? 'Whole line selected' : index === null ? 'Nothing selected' : `Selected: ${alarms[index].text}`}
      </span>
    </div>
  );
}

function WorkStepsList() {
  const [steps, setSteps] = useState([
    { id: 'lockout', label: 'Stop the line and apply lockout', description: 'Cabinet 3A', planned: true },
    { id: 'guard', label: 'Remove the coupling guard', description: '10 min', planned: false },
    { id: 'bearing', label: 'Replace the drive-side bearing', description: 'Bearing 6205-2RS', planned: false },
    { id: 'grease', label: 'Grease and run in for 30 min', description: 'Check vibration below 1.5 mm/s', planned: false },
  ]);
  return (
    <div style={stack('var(--si-sys-sizing-spacing-y-40)')}>
      <span className="typography-body-sm" style={muted}>
        Drag the handle to reorder, or focus it and press Space, then the arrow keys. Tick a step when it is planned.
      </span>
      <List
        draggable
        variant="outline"
        checkbox
        itemGap="sm"
        aria-label="Work steps"
        onItemOrderChange={({ oldIndex, newIndex }) =>
          setSteps((prev) => {
            const next = prev.slice();
            const [moved] = next.splice(oldIndex, 1);
            next.splice(newIndex, 0, moved);
            return next;
          })
        }
      >
        {steps.map((step) => (
          <ListItem
            key={step.id}
            label={step.label}
            description={step.description}
            selected={step.planned}
            ariaLabelCheckbox={`Planned: ${step.label}`}
            ariaLabelDragGripper={`Reorder: ${step.label}`}
            onSelectedChange={(planned) =>
              setSteps((prev) => prev.map((other) => (other.id === step.id ? { ...other, planned } : other)))
            }
          />
        ))}
      </List>
      <span className="typography-body-sm" style={muted}>
        {steps.filter((step) => step.planned).length} of {steps.length} steps planned
      </span>
    </div>
  );
}

function PinnedList() {
  const [pinned, setPinned] = useState(['M-204', 'T-305', 'P-310']);
  const [opened, setOpened] = useState<string | null>(null);
  return (
    <div style={stack('var(--si-sys-sizing-spacing-y-40)')}>
      <List variant="ghost" divider active aria-label="Pinned devices">
        {pinned.map((id) => (
          <ListItem
            key={id}
            label={deviceName(id)}
            description="Line 3 · Running"
            icon="pin"
            actionOnHover
            onItemClick={() => setOpened(id)}
            action={
              <IconButton
                icon="close"
                variant="subtle-tertiary"
                size="16"
                label={`Unpin ${deviceName(id)}`}
                onClick={() => setPinned((prev) => prev.filter((other) => other !== id))}
              />
            }
          />
        ))}
      </List>
      <span className="typography-body-sm" style={muted}>
        {pinned.length === 0 ? 'No pinned devices' : opened ? `Opened ${deviceName(opened)}` : 'Press a device to open it'}
      </span>
    </div>
  );
}

const lineCards = [
  { id: 'l1', title: 'Line 1', text: 'Running · OEE 82.4 %' },
  { id: 'l2', title: 'Line 2', text: 'Running · OEE 77.9 %' },
  { id: 'l3', title: 'Line 3', text: 'Warning · Spindle at 73.5 °C' },
  { id: 'l4', title: 'Line 4', text: 'Off for service' },
  { id: 'l5', title: 'Packaging', text: 'Running · 1,240 parts per hour' },
  { id: 'l6', title: 'Paint shop', text: 'Idle since 09:40' },
];

function CardLists() {
  const [last, setLast] = useState('');
  return (
    <div style={stack('var(--si-sys-sizing-spacing-y-60)')}>
      <CardList label="Lines" maxVisibleCards={4}>
        {lineCards.map((line) => (
          <Card key={line.id} style={{ width: 200 }} variant={line.id === 'l3' ? 'warning' : 'base'}>
            <CardHeader title={line.title} titleSize="h5" />
            <CardContent>
              <span className="typography-body-sm" style={muted}>
                {line.text}
              </span>
            </CardContent>
          </Card>
        ))}
      </CardList>
      <CardList label="Quick tasks" listStyle="scroll" hideShowAll>
        <ActionCard icon="sensor" heading="Add device" subheading="Connect a sensor or drive" onClick={() => setLast('Add device')} />
        <ActionCard icon="maintenance" heading="Create work order" subheading="For one asset or a line" onClick={() => setLast('Create work order')} />
        <ActionCard icon="import" heading="Import recipe" subheading="From a CSV or XML file" onClick={() => setLast('Import recipe')} />
        <ActionCard icon="tasks-done" heading="Shift summary" subheading="Output, OEE and stops" onClick={() => setLast('Shift summary')} />
        <ActionCard icon="electrical-energy" heading="Energy report" subheading="kWh per line and unit" onClick={() => setLast('Energy report')} />
        <PushCard icon="alarm" notification="4" heading="Open alarms" subheading="Line 3" variant="warning" />
      </CardList>
      <span className="typography-body-sm" style={muted}>
        {last ? `Started: ${last}` : 'Scroll the quick tasks sideways; the edges fade while more is hidden.'}
      </span>
    </div>
  );
}

function Steps() {
  const [step, setStep] = useState(1);
  const labels = ['Asset', 'Schedule', 'Details', 'Work steps'];
  return (
    <div style={stack('var(--si-sys-sizing-spacing-y-60)')}>
      <DemoRow label="Order MO-2231">
        <WorkflowSteps selectedIndex={2}>
          <WorkflowStep status="done">Requested</WorkflowStep>
          <WorkflowStep status="done">Approved</WorkflowStep>
          <WorkflowStep status="success">Scheduled</WorkflowStep>
          <WorkflowStep>Done</WorkflowStep>
        </WorkflowSteps>
      </DemoRow>
      <DemoRow label="Clickable">
        <div style={{ maxWidth: '100%', overflowX: 'auto' }}>
          <WorkflowSteps clickable selectedIndex={step} onStepSelected={setStep}>
            {labels.map((label, i) => (
              <WorkflowStep key={label} status={i < step ? 'done' : 'open'}>
                {label}
              </WorkflowStep>
            ))}
          </WorkflowSteps>
        </div>
      </DemoRow>
      <DemoRow label="Vertical">
        <div style={{ width: 240 }}>
          <WorkflowSteps vertical selectedIndex={2}>
            <WorkflowStep status="success">Lockout applied</WorkflowStep>
            <WorkflowStep status="warning">Bearing worn</WorkflowStep>
            <WorkflowStep status="error">Test run failed</WorkflowStep>
            <WorkflowStep disabled>Release line</WorkflowStep>
          </WorkflowSteps>
        </div>
      </DemoRow>
    </div>
  );
}

function Tiles() {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--si-sys-sizing-spacing-x-80)', alignItems: 'flex-start' }}>
      <Tile size="medium" header="Throughput" subheader="parts per hour" footer={<span className="typography-body-sm" style={muted}>Plan 1,300</span>}>
        <span className="typography-display">1,240</span>
      </Tile>
      <Tile size="medium" header="Scrap rate" subheader="of parts made" footer={<span className="typography-body-sm" style={muted}>Target below 2 %</span>}>
        <span className="typography-display">1.8 %</span>
      </Tile>
      <Tile size="small" header="Line 3 · Running" />
      <Tile size="big" header="Energy" subheader="this shift" footer={<span className="typography-body-sm" style={muted}>1,106 kWh last shift</span>}>
        <span className="typography-display">982 kWh</span>
      </Tile>
    </div>
  );
}

function FlipTiles() {
  const [side, setSide] = useState(0);
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--si-sys-sizing-spacing-x-80)', alignItems: 'flex-start' }}>
      <FlipTile header="Inlet temperature · T-305" footer="Updated 10:42" ariaLabelEyeIconButton="Show more temperature values">
        <FlipTileContent>
          <div style={stack('var(--si-sys-sizing-spacing-y-20)')}>
            <span className="typography-display">68 °C</span>
            <span className="typography-body-sm" style={muted}>
              Limit 70 °C
            </span>
          </div>
        </FlipTileContent>
        <FlipTileContent>
          <div style={stack('var(--si-sys-sizing-spacing-y-20)')}>
            <span>Lowest today 61 °C</span>
            <span>Highest today 69 °C</span>
            <span>Average 65 °C</span>
          </div>
        </FlipTileContent>
      </FlipTile>
      <FlipTile
        variant="warning"
        header="Spindle M-204"
        footer="Above 65 °C for 11 min"
        index={side}
        onToggle={setSide}
        ariaLabelEyeIconButton="Show spindle history"
      >
        <FlipTileContent>
          <span className="typography-display">73.5 °C</span>
        </FlipTileContent>
        <FlipTileContent>
          <span>Last service 2026/09/14</span>
        </FlipTileContent>
      </FlipTile>
      <FlipTile variant="outline" header="Air compressor" height="auto" width={220}>
        <FlipTileContent>
          <span className="typography-display">5.1 bar</span>
        </FlipTileContent>
        <FlipTileContent>
          <span>Set point 6.0 bar</span>
        </FlipTileContent>
      </FlipTile>
    </div>
  );
}

const longTrail: BreadcrumbItem[] = [
  { label: 'Erlangen plant', href: '/', icon: 'plant', breadcrumbKey: 'plant' },
  { label: 'Hall 2', breadcrumbKey: 'hall' },
  { label: 'Line 3', breadcrumbKey: 'line' },
  { label: 'Cell 3B', breadcrumbKey: 'cell' },
  { label: 'Motor M-204', breadcrumbKey: 'motor' },
];

function Breadcrumbs() {
  const [last, setLast] = useState('');
  return (
    <div style={stack('var(--si-sys-sizing-spacing-y-40)')}>
      <Breadcrumb
        aria-label="Breadcrumb with folded items"
        items={longTrail}
        visibleItemCount={3}
        onItemClick={(item) => setLast(`Went to ${item.label}`)}
      />
      <Breadcrumb
        aria-label="Breadcrumb with next items"
        items={longTrail.slice(0, 3)}
        nextItems={[{ label: 'Motor M-204' }, { label: 'Pump P-310' }, { label: 'Sensor T-305' }]}
        onItemClick={(item) => setLast(`Went to ${item.label}`)}
        onNextClick={(item) => setLast(`Opened ${item.label}`)}
      />
      <span className="typography-body-sm" style={muted}>
        {last || 'The "..." menu holds the first levels; the last crumb lists the devices on the line.'}
      </span>
    </div>
  );
}

export function StructureSection() {
  return (
    <Section
      title="Hierarchy, lists and tiles"
      description="Trees, groups and lists show assets and records; card lists, workflow steps and tiles summarize them."
    >
      <Demo
        bare
        title="Assets panes"
        description="The iX reference layout: a hierarchy tree, a signals group with a context menu, and a documents list."
      >
        <AssetPanes />
      </Demo>

      <Grid columns={{ base: 1, lg: 2 }} gap={60}>
        <Demo title="Tree" description="Thousands of nodes stay fast. Custom row content shows the latest value.">
          <LargeTree />
        </Demo>
        <Demo
          bare
          title="Group"
          description="A selectable header and items, a context menu in the header and a footer. Escape closes it."
        >
          <AlarmGroup />
        </Demo>
        <Demo title="List with reordering" description="Outline items with checkboxes and drag handles.">
          <WorkStepsList />
        </Demo>
        <Demo title="List with actions" description="Ghost items with dividers; the unpin button shows on hover or focus.">
          <PinnedList />
        </Demo>
      </Grid>

      <Demo bare title="Card list" description="Show all, a 'more cards' end card after the limit, and a sideways-scrolling row.">
        <CardLists />
      </Demo>

      <Grid columns={{ base: 1, lg: 2 }} gap={60}>
        <Demo title="Workflow steps" description="Done, open, success, warning and error, horizontal or vertical.">
          <Steps />
        </Demo>
        <Demo title="Breadcrumb overflow" description="Earlier levels fold into a menu; the current page can list the next level.">
          <Breadcrumbs />
        </Demo>
      </Grid>

      <Demo bare title="Tile" description="One value per tile: small 40 px, medium 80 px, big 160 px.">
        <Tiles />
      </Demo>

      <Demo bare title="Flip tile" description="The eye button turns the tile to its next side. Status variants color the frame and footer.">
        <FlipTiles />
      </Demo>
    </Section>
  );
}
