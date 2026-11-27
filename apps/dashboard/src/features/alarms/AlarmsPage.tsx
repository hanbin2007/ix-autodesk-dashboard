import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  Button,
  Card,
  CardContent,
  Chip,
  ConfirmDialog,
  EmptyState,
  FilterBar,
  IconButton,
  MessageBar,
  PageHeader,
  SearchInput,
  StatusLabel,
  TabPanel,
  Table,
  Tabs,
  formatDateTime,
  formatRelative,
  useToast,
} from '@ixa/ui';
import type { TableColumn } from '@ixa/ui';
import { LineFilter } from '../../components/Filters';
import type { Alarm, AlarmSeverity } from '../../data/types';
import { useQuery } from '../../hooks/useQuery';
import { useReferenceData } from '../../hooks/useReferenceData';
import { useSettings } from '../../hooks/useSettings';
import { severityMeta, severityOrder } from '../../lib/domain';
import { api } from '../../services/api';
import styles from './Alarms.module.css';

type Tab = 'active' | 'acknowledged' | 'all';
const TABS: Tab[] = ['active', 'acknowledged', 'all'];

/**
 * Alarm list with acknowledgement. URL parameters: ?tab=, ?severity=, ?lines=, ?asset= filter
 * the list; ?focus=ID highlights one alarm (links from the header and overview).
 */
export function AlarmsPage() {
  const toast = useToast();
  const [settings] = useSettings();
  const [params, setParams] = useSearchParams();
  const tabParam = params.get('tab') as Tab | null;
  const tab: Tab = tabParam && TABS.includes(tabParam) ? tabParam : 'active';
  const { lineName, validLineIds } = useReferenceData();
  const severities = (params.get('severity') ?? '').split(',').filter((s): s is AlarmSeverity => severityOrder.includes(s as AlarmSeverity));
  const lineIds = validLineIds((params.get('lines') ?? '').split(',').filter(Boolean));
  const assetId = params.get('asset') ?? undefined;
  const focusId = params.get('focus');
  const [query, setQuery] = useState('');
  const [selection, setSelection] = useState<string[]>([]);
  const [confirming, setConfirming] = useState<string[] | null>(null);
  const [acknowledging, setAcknowledging] = useState(false);

  const setParam = (key: string, value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        next.delete('focus');
        return next;
      },
      { replace: true },
    );

  // Closing the focused alarm's bar ends after its fade: clear the focus only if it is still that alarm.
  const closeFocus = (id: string) =>
    setParams(
      (prev) => {
        if (prev.get('focus') !== id) return prev;
        const next = new URLSearchParams(prev);
        next.delete('focus');
        return next;
      },
      { replace: true },
    );

  const { data, isLoading, isFetching } = useQuery(['alarms', 'all'], () => api.getAlarms(), {
    refreshMs: settings.liveUpdates ? settings.refreshSeconds * 1000 : undefined,
  });

  const scoped = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? [])
      .filter((a) => !lineIds.length || lineIds.includes(a.lineId))
      .filter((a) => !assetId || a.assetId === assetId)
      .filter((a) => !q || `${a.id} ${a.assetId} ${a.message}`.toLowerCase().includes(q));
  }, [data, lineIds, assetId, query]);

  const counts = {
    active: scoped.filter((a) => a.state === 'active').length,
    acknowledged: scoped.filter((a) => a.state === 'acknowledged').length,
    all: scoped.length,
  };
  const inTab = scoped.filter((a) => tab === 'all' || a.state === tab);
  const rows = inTab.filter((a) => !severities.length || severities.includes(a.severity));
  // Everything the bulk actions touch is what the filters show: the same set for the count,
  // the confirmation and the request.
  const activeInView = rows.filter((a) => a.state === 'active').map((a) => a.id);
  const activeSelected = selection.filter((id) => activeInView.includes(id));
  const filtered = Boolean(severities.length || lineIds.length || assetId || query.trim());

  // Drop selections that left the view (acknowledged, filtered out).
  const rowIds = rows.map((a) => a.id).join();
  useEffect(() => {
    const visible = new Set(rowIds.split(','));
    setSelection((s) => (s.every((id) => visible.has(id)) ? s : s.filter((id) => visible.has(id))));
  }, [rowIds]);

  const acknowledge = async (ids: string[]) => {
    setAcknowledging(true);
    try {
      const count = await api.acknowledgeAlarms(ids);
      toast.show({
        title: count === 1 ? 'Alarm acknowledged' : `${count} alarms acknowledged`,
        message: 'They move to the Acknowledged tab.',
        type: 'success',
      });
      setSelection([]);
    } finally {
      setAcknowledging(false);
      setConfirming(null);
    }
  };

  const toggleSeverity = (severity: AlarmSeverity) => {
    const next = severities.includes(severity) ? severities.filter((s) => s !== severity) : [...severities, severity];
    setParam('severity', next.length ? next.join(',') : null);
  };

  const columns: TableColumn<Alarm>[] = [
    {
      key: 'severity',
      header: 'Severity',
      sortValue: (a) => severityMeta[a.severity].rank,
      numeric: false,
      render: (a) => <StatusLabel status={severityMeta[a.severity].status}>{severityMeta[a.severity].label}</StatusLabel>,
    },
    {
      key: 'message',
      header: 'Alarm',
      sortValue: (a) => a.message,
      minWidth: 220,
      render: (a) => (
        <div className={styles.cellStack}>
          <span className="typography-body-sbold">{a.message}</span>
          <span className={styles.muted}>{a.id}</span>
        </div>
      ),
    },
    {
      key: 'asset',
      header: 'Asset',
      sortValue: (a) => a.assetId,
      render: (a) => (
        <Link to={`/assets?asset=${a.assetId}`} className={styles.link} onClick={(e) => e.stopPropagation()}>
          {a.assetId}
        </Link>
      ),
    },
    {
      key: 'line',
      header: 'Line',
      sortValue: (a) => a.lineId,
      hideBelow: 'lg',
      render: (a) => lineName(a.lineId),
    },
    {
      key: 'raised',
      header: 'Raised',
      sortValue: (a) => a.raisedAt,
      render: (a) => (
        <div className={styles.cellStack}>
          <span className="ixa-tabular-nums">{formatDateTime(new Date(a.raisedAt))}</span>
          <span className={styles.muted}>{formatRelative(new Date(a.raisedAt))}</span>
        </div>
      ),
    },
    {
      key: 'state',
      header: 'State',
      sortValue: (a) => a.state,
      hideBelow: 'md',
      render: (a) =>
        a.state === 'active' ? (
          <span className={styles.activeState}>Active</span>
        ) : (
          <div className={styles.cellStack}>
            <span>Acknowledged</span>
            <span className={styles.muted}>{a.acknowledgedBy}</span>
          </div>
        ),
    },
    {
      key: 'actions',
      header: <span className="ixa-visually-hidden">Actions</span>,
      align: 'end',
      width: 56,
      render: (a) =>
        a.state === 'active' ? (
          <IconButton
            icon="check"
            label={`Acknowledge ${a.id}`}
            size="sm"
            variant="secondary"
            onClick={(e) => {
              e.stopPropagation();
              void acknowledge([a.id]);
            }}
          />
        ) : null,
    },
  ];

  const focused = focusId ? data?.find((a) => a.id === focusId) : undefined;

  return (
    <>
      <PageHeader
        title="Alarms"
        subtitle={assetId ? `Alarms on ${assetId}` : 'Every alarm from the last 7 days'}
        actions={
          tab !== 'acknowledged' &&
          activeInView.length > 0 && (
            <Button variant="secondary" icon="double-check" onClick={() => setConfirming(activeInView)}>
              {filtered ? `Acknowledge ${activeInView.length} shown` : 'Acknowledge all active'}
            </Button>
          )
        }
      />

      {focused && (
        <MessageBar
          // One bar per alarm: a bar still fading out can't act for the next focused alarm.
          key={focused.id}
          type={focused.severity}
          title={`${focused.assetId} · ${focused.message}`}
          onClose={() => closeFocus(focused.id)}
          action={
            focused.state === 'active' ? (
              <Button size="sm" variant="secondary" icon="check" onClick={() => void acknowledge([focused.id])}>
                Acknowledge
              </Button>
            ) : undefined
          }
          className={styles.focus}
        >
          {severityMeta[focused.severity].label} · raised {formatDateTime(new Date(focused.raisedAt))} ({formatRelative(new Date(focused.raisedAt))})
          {focused.state === 'acknowledged' ? ` · acknowledged by ${focused.acknowledgedBy}` : ' · not acknowledged yet'}
        </MessageBar>
      )}

      <FilterBar>
        <SearchInput label="Search" placeholder="Message, asset or id" value={query} onValueChange={setQuery} className={styles.search} />
        <LineFilter value={lineIds} onChange={(ids) => setParam('lines', ids.length ? ids.join(',') : null)} />
        <div className={styles.chips} role="group" aria-label="Severity">
          <span className={styles.chipsLabel} aria-hidden="true">
            Severity
          </span>
          <div className={styles.chipRow}>
            {severityOrder.map((s) => (
              <Chip key={s} selected={severities.includes(s)} onClick={() => toggleSeverity(s)}>
                {severityMeta[s].label} {inTab.filter((a) => a.severity === s).length}
              </Chip>
            ))}
          </div>
        </div>
        {assetId && (
          <Chip filter onClose={() => setParam('asset', null)} closeLabel="Show all assets">
            Asset {assetId}
          </Chip>
        )}
      </FilterBar>

      <Card>
        <Tabs<Tab>
          id="alarm-tabs"
          aria-label="Alarms by state"
          value={tab}
          onChange={(t) => setParam('tab', t === 'active' ? null : t)}
          className={styles.tabs}
          items={[
            { value: 'active', label: 'Active', counter: counts.active },
            { value: 'acknowledged', label: 'Acknowledged', counter: counts.acknowledged },
            { value: 'all', label: 'All', counter: counts.all },
          ]}
        />
        <TabPanel tabsId="alarm-tabs" value={tab} active>
          <CardContent>
            {activeSelected.length > 0 && (
              <div className={styles.bulkBar} role="region" aria-label="Selected alarms">
                <span className="typography-body-sbold">{activeSelected.length} selected</span>
                <Button size="sm" icon="check" onClick={() => setConfirming(activeSelected)}>
                  Acknowledge selected
                </Button>
                <Button size="sm" variant="tertiary" onClick={() => setSelection([])}>
                  Clear selection
                </Button>
              </div>
            )}
            <Table
              caption="Alarms"
              columns={columns}
              rows={rows}
              rowKey={(a) => a.id}
              loading={isLoading || (isFetching && !data)}
              selectable={tab === 'active' && activeInView.length > 0}
              selectedKeys={selection}
              onSelectionChange={setSelection}
              activeRowKey={focusId}
              defaultSort={{ key: 'raised', direction: 'desc' }}
              pageSize={15}
              pageSizeOptions={[15, 30, 60]}
              emptyState={
                <EmptyState
                  layout="compact"
                  icon={tab === 'active' ? 'success' : 'search'}
                  title={tab === 'active' ? 'No active alarms' : 'No alarms match'}
                  description={tab === 'active' ? 'Every alarm in this view is acknowledged.' : 'Try other filters.'}
                />
              }
            />
          </CardContent>
        </TabPanel>
        {/* Every tab's panel exists, so each tab's aria-controls points at a real element. */}
        {TABS.filter((t) => t !== tab).map((t) => (
          <TabPanel key={t} tabsId="alarm-tabs" value={t} active={false}>
            {null}
          </TabPanel>
        ))}
      </Card>

      <ConfirmDialog
        open={confirming !== null}
        title={confirming && confirming.length === 1 ? 'Acknowledge 1 alarm?' : `Acknowledge ${confirming?.length ?? 0} alarms?`}
        confirmLabel={confirming && confirming.length === 1 ? 'Acknowledge alarm' : `Acknowledge ${confirming?.length ?? 0} alarms`}
        loading={acknowledging}
        onCancel={() => setConfirming(null)}
        onConfirm={() => confirming && void acknowledge(confirming)}
      >
        Acknowledging records that you have seen the alarm. It does not fix the cause; the asset keeps its status until the
        condition clears.
      </ConfirmDialog>
    </>
  );
}
