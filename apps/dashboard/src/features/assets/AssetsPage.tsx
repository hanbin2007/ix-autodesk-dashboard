import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Button,
  Card,
  CardContent,
  EmptyState,
  FilterBar,
  IconButton,
  MultiSelect,
  PageHeader,
  Pane,
  PaneLayout,
  SearchInput,
  SegmentedControl,
  Table,
  useAppShell,
  useToast,
} from '@ixa/ui';
import { LineFilter } from '../../components/Filters';
import type { AssetStatus } from '../../data/types';
import { useQuery } from '../../hooks/useQuery';
import { useReferenceData } from '../../hooks/useReferenceData';
import { useSettings } from '../../hooks/useSettings';
import { useStoredFlag } from '../../hooks/useStoredFlag';
import { downloadCsv } from '../../lib/csv';
import { assetStatusMeta, assetStatusOrder } from '../../lib/domain';
import { api } from '../../services/api';
import { WorkOrderModal } from '../maintenance/WorkOrderModal';
import { AssetDetails } from './AssetDetails';
import { AssetDrawer } from './AssetDrawer';
import { AssetHierarchy } from './AssetHierarchy';
import { AssetTiles } from './AssetTiles';
import { ScopeDetails } from './ScopeDetails';
import { assetColumns } from './assetColumns';
import { useAssetsView } from './useAssetsView';
import styles from './Assets.module.css';

const statusOptions = assetStatusOrder.map((s) => ({ value: s, label: assetStatusMeta[s].label }));

/**
 * Every asset with live readings, laid out as the iX reference Assets page: the Hierarchy pane
 * (plant, lines, assets) scopes the table, and the Details pane shows the open asset, or the
 * chosen plant or line. Both panes collapse to a 40px strip. On phones the panes give way to a
 * line filter and a details drawer. State lives in the URL (see useAssetsView).
 */
export function AssetsPage() {
  const view = useAssetsView();
  const { query, lineIds, statuses, assetId, filtered } = view;
  const { breakpoint } = useAppShell();
  const withPanes = breakpoint !== 'sm';
  const { site, lineLabel } = useReferenceData();
  const [layout, setLayout] = useState<'table' | 'tiles'>('table');
  const [workOrderFor, setWorkOrderFor] = useState<string | null>(null);
  const [settings] = useSettings();
  const toast = useToast();

  // Pane states are remembered per layout. On md there is no room for both panes beside the table,
  // so the hierarchy floats over it (iX floating pane) and starts closed; on lg both sit inline.
  const wide = breakpoint === 'lg';
  const [hierarchyOpen, setHierarchyOpen] = useStoredFlag(`plant-ops-assets-hierarchy-${wide ? 'lg' : 'md'}`, wide);
  const [detailsOpen, setDetailsOpen] = useStoredFlag('plant-ops-assets-details', true);
  // Opening an asset (a row, a tree node or a link from another page) shows its details.
  useEffect(() => {
    if (assetId && withPanes) setDetailsOpen(true);
  }, [assetId, withPanes, setDetailsOpen]);

  const { data, isLoading, isFetching, isPreviousData } = useQuery(['assets', query, lineIds, statuses], () =>
    api.getAssets({ query, lineIds, statuses }),
  );
  // Every asset, live: status marks in the tree and the plant or line summary.
  const everything = useQuery(['assets-all'], () => api.getAssets(), { enabled: withPanes });
  const assets = data ?? [];
  const columns = useMemo(() => assetColumns(settings.temperatureUnit, lineLabel), [settings.temperatureUnit, lineLabel]);
  const scopeLabel = lineIds.length ? lineIds.map(lineLabel).join(', ') : site.name;

  const exportCsv = () => {
    if (isPreviousData) return;
    downloadCsv(
      'assets.csv',
      ['Id', 'Name', 'Type', 'Line', 'Status', 'Utilization (%)', 'Temperature (°C)', 'Power (kW)', 'Health', 'Firmware', 'Installed', 'Next service'],
      assets.map((a) => [
        a.id,
        a.name,
        a.type,
        a.lineId,
        assetStatusMeta[a.status].label,
        a.utilization,
        a.temperatureC,
        a.powerKw,
        a.health,
        a.firmware,
        a.installedAt,
        a.nextServiceAt,
      ]),
    );
    toast.show({ title: 'Export ready', message: `${assets.length} assets.`, type: 'success' });
  };

  // Rows from the previous filter's result stay visible (dimmed) but can't be opened. Opening a
  // row also opens a collapsed Details pane, even for the asset already shown.
  const open = (id: string) => {
    if (isPreviousData) return;
    view.openAsset(id);
    if (withPanes) setDetailsOpen(true);
  };

  const content = (
    <>
      <PageHeader
        title="Assets"
        subtitle={data ? `${assets.length} ${filtered ? 'matching assets' : 'assets'} · ${scopeLabel}` : 'Loading assets…'}
        actions={
          <Button variant="secondary" icon="export" onClick={exportCsv} disabled={!assets.length || isPreviousData}>
            Export CSV
          </Button>
        }
      />
      <FilterBar
        actions={
          <SegmentedControl
            aria-label="View"
            value={layout}
            onChange={setLayout}
            options={[
              { value: 'table', label: 'Table', icon: 'table', iconOnly: true },
              { value: 'tiles', label: 'Tiles', icon: 'tiles', iconOnly: true },
            ]}
          />
        }
      >
        <SearchInput label="Search" placeholder="Name, id or type" value={query} onValueChange={view.setQuery} className={styles.search} />
        {/* With panes, the hierarchy is the line filter. */}
        {!withPanes && <LineFilter value={lineIds} onChange={view.setLineIds} />}
        <MultiSelect<AssetStatus>
          label="Status"
          allLabel="All statuses"
          options={statusOptions}
          value={statuses}
          onChange={view.setStatuses}
          width={180}
        />
        {filtered && (
          <Button variant="tertiary" icon="clear-filter" onClick={view.clearFilters}>
            Clear filters
          </Button>
        )}
      </FilterBar>

      {layout === 'table' ? (
        <Card>
          <CardContent>
            <Table
              caption="Assets"
              columns={columns}
              rows={assets}
              rowKey={(a) => a.id}
              loading={isLoading || isFetching}
              onRowClick={isPreviousData ? undefined : (a) => open(a.id)}
              activeRowKey={assetId}
              defaultSort={{ key: 'status', direction: 'desc' }}
              pageSize={10}
              pageSizeOptions={[10, 25, 50]}
              stickyHeader
              emptyState={
                <EmptyState
                  layout="compact"
                  icon="search"
                  title="No assets match"
                  description="Try another name, or clear the filters."
                  action={
                    <Button variant="secondary" onClick={view.clearFilters}>
                      Clear filters
                    </Button>
                  }
                />
              }
            />
          </CardContent>
        </Card>
      ) : (
        <AssetTiles assets={assets} loading={isLoading} unit={settings.temperatureUnit} onOpen={open} />
      )}
    </>
  );

  const workOrderModal = (
    <WorkOrderModal open={workOrderFor !== null} defaultAssetId={workOrderFor ?? undefined} onClose={() => setWorkOrderFor(null)} />
  );

  if (!withPanes) {
    return (
      <>
        {content}
        <AssetDrawer assetId={assetId} onClose={() => view.openAsset(null)} onPlanMaintenance={setWorkOrderFor} />
        {workOrderModal}
      </>
    );
  }

  let details: ReactNode;
  if (assetId) {
    details = <AssetDetails key={assetId} assetId={assetId} onPlanMaintenance={setWorkOrderFor} />;
  } else {
    details = <ScopeDetails assets={everything.data} lineIds={lineIds} statuses={statuses} onStatusesChange={view.setStatuses} />;
  }

  return (
    <>
      <PaneLayout
        contentClassName={styles.content}
        left={
          <Pane
            heading="Hierarchy"
            icon="tree"
            size="240px"
            variant={wide ? 'inline' : 'floating'}
            expanded={hierarchyOpen}
            onExpandedChange={setHierarchyOpen}
            noPadding
          >
            <AssetHierarchy assets={everything.data} selectedId={view.hierarchyId} onSelect={view.selectInHierarchy} />
          </Pane>
        }
        right={
          <Pane
            heading="Details"
            icon="info"
            size="320px"
            expanded={detailsOpen}
            onExpandedChange={setDetailsOpen}
            header={
              assetId && (
                <IconButton icon="close" variant="subtle-tertiary" label="Close asset details" onClick={() => view.openAsset(null)} />
              )
            }
          >
            {details}
          </Pane>
        }
      >
        {content}
      </PaneLayout>
      {workOrderModal}
    </>
  );
}
