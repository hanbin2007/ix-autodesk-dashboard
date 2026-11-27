import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Blind,
  Breadcrumb,
  Button,
  Card,
  CardContent,
  EmptyState,
  Grid,
  IconButton,
  KeyValueList,
  Pagination,
  ProgressBar,
  SearchInput,
  Section,
  StatusLabel,
  TabPanel,
  Table,
  Tabs,
  Toggle,
  formatValue,
  useToast,
} from '@ixa/ui';
import type { TabItem, TableColumn, TabsProps } from '@ixa/ui';
import { Demo, DemoRow } from './Demo';
import { demoAssets } from './sampleData';
import type { DemoAsset } from './sampleData';
import styles from './UiKitPage.module.css';

const severityRank = { critical: 0, danger: 1, warning: 2, caution: 3, information: 4, success: 5, neutral: 6 };

const columns: TableColumn<DemoAsset>[] = [
  { key: 'id', header: 'Asset', sortable: true, width: 96, render: (row) => <span className={styles.mono}>{row.id}</span> },
  { key: 'name', header: 'Name', sortable: true, minWidth: 140 },
  { key: 'line', header: 'Line', sortable: true, hideBelow: 'md' },
  {
    key: 'status',
    header: 'Status',
    sortValue: (row) => severityRank[row.status],
    render: (row) => <StatusLabel status={row.status}>{row.statusLabel}</StatusLabel>,
  },
  {
    key: 'utilization',
    header: 'Utilization',
    numeric: true,
    sortValue: (row) => row.utilization,
    hideBelow: 'lg',
    minWidth: 140,
    render: (row) => (
      <ProgressBar value={row.utilization} size="sm" valueText aria-label={`Utilization of ${row.name}`} />
    ),
  },
  { key: 'temperature', header: 'Temp.', numeric: true, sortValue: (r) => r.temperature, render: (r) => formatValue(r.temperature, '°C', { decimals: 1 }) },
  { key: 'power', header: 'Power', numeric: true, sortValue: (r) => r.power, render: (r) => formatValue(r.power, 'kW', { decimals: 1 }) },
];

type TabsDemoProps = Omit<TabsProps, 'items' | 'value' | 'defaultValue' | 'onChange' | 'id'> & {
  id: string;
  items: TabItem[];
  panels: Record<string, ReactNode>;
};

/** A tab bar with its panels, so every tab controls a real panel. */
function TabsDemo({ id, items, panels, ...tabProps }: TabsDemoProps) {
  const [value, setValue] = useState(items.find((item) => !item.disabled)?.value ?? '');
  return (
    <div>
      <Tabs id={id} items={items} value={value} onChange={setValue} {...tabProps} />
      {items.map((item) => (
        <TabPanel key={item.value} tabsId={id} value={item.value} active={value === item.value} className={styles.tabPanel}>
          {panels[item.value]}
        </TabPanel>
      ))}
    </div>
  );
}

const alarmTabs: TabItem[] = [
  { value: 'active', label: 'Active', counter: 4 },
  { value: 'acknowledged', label: 'Acknowledged', counter: 12 },
  { value: 'history', label: 'History', icon: 'history' },
  { value: 'rules', label: 'Rules', disabled: true },
];

const viewTabs: TabItem[] = [
  { value: 'chart', label: 'Chart', icon: 'linechart', iconOnly: true },
  { value: 'table', label: 'Table', icon: 'table', iconOnly: true },
  { value: 'map', label: 'Plant map', icon: 'map', iconOnly: true },
];

const areaTabs: TabItem[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'energy', label: 'Energy' },
  { value: 'quality', label: 'Quality' },
];

const roundedTabs: TabItem[] = [
  { value: 'alarms', label: 'Alarms', icon: 'alarm-bell', counter: 4 },
  { value: 'maintenance', label: 'Maintenance', icon: 'maintenance', counter: 2 },
  { value: 'energy', label: 'Energy', icon: 'electrical-energy' },
  { value: 'quality', label: 'Quality', icon: 'shield-check' },
];

export function DataSection() {
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [active, setActive] = useState<DemoAsset | null>(null);
  const [striped, setStriped] = useState(true);
  const [page, setPage] = useState(4);
  const [pageSize, setPageSize] = useState(25);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? demoAssets.filter((a) => `${a.id} ${a.name} ${a.line}`.toLowerCase().includes(q)) : demoAssets;
  }, [query]);

  return (
    <Section title="Data and navigation" description="Tables sort, select, paginate and show empty states; tabs and breadcrumbs orient.">
      <Demo
        title="Table"
        description="Sort by any column, select rows, select a row to see its details. Search for “pump” to see the empty state."
      >
        <div className={styles.tableToolbar}>
          <SearchInput aria-label="Search assets" placeholder="Search assets" value={query} onValueChange={setQuery} />
          <span className={styles.note}>
            {selected.length > 0 ? `${selected.length} selected` : `${rows.length} assets`}
          </span>
          {selected.length > 0 && (
            <Button size="sm" variant="tertiary" onClick={() => setSelected([])}>
              Clear selection
            </Button>
          )}
          <Toggle className={styles.toolbarEnd} label="Striped rows" checked={striped} onChange={setStriped} />
        </div>
        <Table
          caption="Assets on the Riverside plant"
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          defaultSort={{ key: 'status', direction: 'asc' }}
          selectable
          selectedKeys={selected}
          onSelectionChange={setSelected}
          onRowClick={setActive}
          activeRowKey={active?.id ?? null}
          striped={striped}
          pageSize={5}
          pageSizeOptions={[5, 10, 25]}
          emptyState={
            <EmptyState
              layout="compact"
              icon="search"
              title="No assets match"
              description={`Nothing matches “${query}”.`}
              action={
                <Button size="sm" variant="secondary" onClick={() => setQuery('')}>
                  Clear search
                </Button>
              }
            />
          }
        />
        {active && (
          <Card variant="outline" className={styles.spacerTop}>
            <CardContent>
              <KeyValueList
                layout="grid"
                columns={4}
                items={[
                  { label: 'Selected asset', value: `${active.id} ${active.name}` },
                  { label: 'Line', value: active.line },
                  { label: 'Status', value: <StatusLabel status={active.status}>{active.statusLabel}</StatusLabel> },
                  { label: 'Power', value: formatValue(active.power, 'kW', { decimals: 1 }) },
                ]}
              />
            </CardContent>
          </Card>
        )}
      </Demo>

      <Grid columns={{ base: 1, lg: 2 }} gap={60}>
        <Demo title="Tabs" description="Arrow keys move between tabs. Counters, icons, icon-only and small tabs.">
          <TabsDemo
            id="uikit-alarm-tabs"
            aria-label="Alarm views"
            items={alarmTabs}
            panels={{
              active: '4 active alarms, 2 of them critical.',
              acknowledged: '12 alarms acknowledged in this shift.',
              history: 'Alarm history for the last 30 days.',
              rules: 'Rules',
            }}
          />
          <TabsDemo
            id="uikit-view-tabs"
            aria-label="Output view"
            size="sm"
            items={viewTabs}
            panels={{
              chart: 'Line 3 output per hour, as a chart.',
              table: 'Line 3 output per hour, as a table.',
              map: 'Line 3 on the plant map.',
            }}
          />
        </Demo>

        <Demo title="Tab layouts" description="Stretched to the full width with the line on top, and rounded icon tabs.">
          <TabsDemo
            id="uikit-area-tabs"
            aria-label="Line 3 area"
            layout="stretched"
            placement="top"
            items={areaTabs}
            panels={{
              overview: 'Line 3 runs at 87 % utilization.',
              energy: 'Line 3 draws 42.6 kW, 3 % below plan.',
              quality: 'Scrap rate 1.8 % this shift.',
            }}
          />
          <TabsDemo
            id="uikit-rounded-tabs"
            aria-label="Line 3 topics"
            rounded
            items={roundedTabs}
            panels={{
              alarms: '4 open alarms on Line 3.',
              maintenance: '2 work orders due this week.',
              energy: '1,106 kWh in the last shift.',
              quality: 'No quality holds.',
            }}
          />
        </Demo>
      </Grid>

      <Grid columns={{ base: 1, lg: 2 }} gap={60}>
        <Demo title="Breadcrumb">
          <Breadcrumb
            items={[
              { label: 'Plant overview', href: '/' },
              { label: 'Line 3', href: '/assets' },
              { label: 'Motor M-204' },
            ]}
          />
          <Breadcrumb
            aria-label="Breadcrumb with icons"
            items={[
              { label: 'Riverside', href: '/', icon: 'plant' },
              { label: 'Line 3', href: '/assets' },
              { label: 'Motor M-204', icon: 'drive' },
            ]}
          />
        </Demo>

        <Demo title="Pagination" description="Both bars move through the same 1,237 events.">
          <Pagination
            page={page}
            pageSize={pageSize}
            totalItems={1237}
            onPageChange={setPage}
            pageSizeOptions={[10, 25, 50]}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
          <DemoRow label="Advanced">
            <Pagination advanced page={page} pageSize={pageSize} totalItems={1237} onPageChange={setPage} />
          </DemoRow>
        </Demo>
      </Grid>

      <Demo title="Blind" description="Collapsible sections. A status variant adds a strip on the left; actions don't toggle the blind.">
        <Blind
          title="Drive parameters"
          sublabel="6 values"
          icon="drive"
          actions={
            <IconButton
              icon="pen"
              label="Edit drive parameters"
              size="16"
              onClick={() => toast.show({ title: 'Edit drive parameters', message: 'M-204, 6 values.' })}
            />
          }
        >
          <KeyValueList
            items={[
              { label: 'Rated speed', value: '2,950 rpm' },
              { label: 'Rated current', value: '41.5 A' },
              { label: 'Acceleration ramp', value: '2.0 s' },
            ]}
          />
        </Blind>
        <Blind title="Alarms on this motor" sublabel="1 active" variant="warning" defaultOpen={false}>
          <p className={styles.note}>Spindle M-204 · Above 65 °C since 10:31.</p>
        </Blind>
        <Blind title="Safety interlocks" sublabel="1 bypassed" variant="critical" outline={false} defaultOpen={false}>
          <p className={styles.note}>Door switch S-12 bypassed by A. Morgan at 08:05. Remove the bypass before the next start.</p>
        </Blind>
        <Blind title="Maintenance history" meta="3 entries" outline={false} defaultOpen={false}>
          <p className={styles.note}>Bearing replaced Oct 28. Coolant pump serviced Sep 14. Annual inspection Jun 2.</p>
        </Blind>
      </Demo>
    </Section>
  );
}
