import { useMemo, useState } from 'react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  EmptyState,
  Grid,
  IconButton,
  Kpi,
  Menu,
  PageHeader,
  StatusLabel,
  TabPanel,
  Table,
  Tabs,
  formatDate,
  useToast,
} from '@ixa/ui';
import type { MenuEntry, TableColumn } from '@ixa/ui';
import type { WorkOrder, WorkOrderStatus } from '../../data/types';
import { useQuery } from '../../hooks/useQuery';
import { useReferenceData } from '../../hooks/useReferenceData';
import { daysUntil, priorityMeta, workOrderStatusMeta } from '../../lib/domain';
import { api } from '../../services/api';
import { WorkOrderModal } from './WorkOrderModal';
import styles from './Maintenance.module.css';

type Tab = WorkOrderStatus | 'all';

/** Work orders: create, start, finish and delete, with overdue work called out. */
export function MaintenancePage() {
  const toast = useToast();
  const { people, assetName } = useReferenceData();
  const [tab, setTab] = useState<Tab>('open');
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<WorkOrder | null>(null);
  const { data, isLoading, isFetching } = useQuery(['work-orders'], () => api.getWorkOrders());
  const orders = data ?? [];

  const counts = useMemo(
    () => ({
      open: orders.filter((w) => w.status === 'open').length,
      'in-progress': orders.filter((w) => w.status === 'in-progress').length,
      done: orders.filter((w) => w.status === 'done').length,
      all: orders.length,
      overdue: orders.filter((w) => w.status !== 'done' && daysUntil(w.dueDate) < 0).length,
    }),
    [orders],
  );
  const shown = tab === 'all' ? orders : orders.filter((w) => w.status === tab);

  const move = async (order: WorkOrder, status: WorkOrderStatus) => {
    await api.updateWorkOrderStatus(order.id, status);
    toast.show({
      title: status === 'done' ? 'Work order done' : status === 'in-progress' ? 'Work started' : 'Work order reopened',
      message: `${order.id} · ${order.title}`,
      type: 'success',
      action: { label: 'Undo', onClick: () => void api.updateWorkOrderStatus(order.id, order.status) },
    });
  };

  const columns: TableColumn<WorkOrder>[] = [
    {
      key: 'title',
      header: 'Work order',
      sortValue: (w) => w.title,
      minWidth: 220,
      render: (w) => (
        <div className={styles.cellStack}>
          <span className="typography-body-sbold">{w.title}</span>
          <span className={styles.muted}>
            {w.id} · {assetName(w.assetId)}
          </span>
        </div>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      sortValue: (w) => priorityMeta[w.priority].rank,
      render: (w) => (
        <Badge type="label" variant={priorityMeta[w.priority].variant} appearance="subtle">
          {priorityMeta[w.priority].label}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (w) => w.status,
      render: (w) => <StatusLabel status={workOrderStatusMeta[w.status].status}>{workOrderStatusMeta[w.status].label}</StatusLabel>,
    },
    {
      key: 'assignee',
      header: 'Assignee',
      hideBelow: 'md',
      sortValue: (w) => people.find((p) => p.id === w.assigneeId)?.name,
      render: (w) => {
        const person = people.find((p) => p.id === w.assigneeId);
        return person ? (
          <span className={styles.person}>
            <Avatar name={person.name} size="2xs" />
            {person.name}
          </span>
        ) : (
          '—'
        );
      },
    },
    {
      key: 'due',
      header: 'Due',
      sortValue: (w) => w.dueDate,
      render: (w) => {
        const days = daysUntil(w.dueDate);
        const late = w.status !== 'done' && days < 0;
        return (
          <span className={late ? styles.overdue : undefined}>
            {formatDate(new Date(`${w.dueDate}T12:00:00`))}
            {late && ` · ${-days} d overdue`}
          </span>
        );
      },
    },
    {
      key: 'actions',
      header: <span className="ixa-visually-hidden">Actions</span>,
      align: 'end',
      width: 56,
      render: (w) => {
        const items: MenuEntry[] = [
          ...(w.status === 'open' ? [{ id: 'start', label: 'Start work', icon: 'play' as const, onSelect: () => void move(w, 'in-progress') }] : []),
          ...(w.status !== 'done' ? [{ id: 'done', label: 'Mark as done', icon: 'check' as const, onSelect: () => void move(w, 'done') }] : []),
          ...(w.status === 'done' ? [{ id: 'reopen', label: 'Reopen', icon: 'undo' as const, onSelect: () => void move(w, 'open') }] : []),
          { type: 'divider', id: 'd' },
          { id: 'delete', label: 'Delete…', icon: 'trashcan', danger: true, onSelect: () => setDeleting(w) },
        ];
        return (
          <Menu
            placement="bottom-end"
            items={items}
            trigger={(props) => <IconButton {...props} icon="context-menu" label={`Actions for ${w.id}`} size="sm" variant="subtle" />}
          />
        );
      },
    },
  ];

  return (
    <>
      <PageHeader
        title="Maintenance"
        subtitle="Work orders for every line"
        actions={
          <Button icon="add" onClick={() => setCreating(true)}>
            New work order
          </Button>
        }
      />
      <Card className={styles.kpis}>
        <CardContent>
          <Grid columns={{ base: 2, lg: 4 }} gap={80}>
        <Kpi surface={false} label="Open" value={counts.open} />
        <Kpi surface={false} label="In progress" value={counts['in-progress']} state={counts['in-progress'] ? 'information' : 'neutral'} />
        <Kpi
          surface={false}
          label="Overdue"
          value={counts.overdue}
          state={counts.overdue ? 'danger' : 'success'}
          stateLabel={counts.overdue ? 'Past due date' : 'On schedule'}
        />
        <Kpi surface={false} label="Done" value={counts.done} state="success" />
          </Grid>
        </CardContent>
      </Card>
      <Card>
        <Tabs<Tab>
          id="work-orders"
          aria-label="Work orders by status"
          value={tab}
          onChange={setTab}
          className={styles.tabs}
          items={[
            { value: 'open', label: 'Open', counter: counts.open },
            { value: 'in-progress', label: 'In progress', counter: counts['in-progress'] },
            { value: 'done', label: 'Done', counter: counts.done },
            { value: 'all', label: 'All', counter: counts.all },
          ]}
        />
        <TabPanel tabsId="work-orders" value={tab} active>
          <CardContent>
            <Table
              caption="Work orders"
              columns={columns}
              rows={shown}
              rowKey={(w) => w.id}
              loading={isLoading || isFetching}
              defaultSort={{ key: 'due', direction: 'asc' }}
              pageSize={10}
              emptyState={
                <EmptyState
                  layout="compact"
                  icon="tasks-done"
                  title={tab === 'done' ? 'Nothing done yet' : 'No work orders here'}
                  description="Create a work order when an asset needs attention."
                  action={
                    <Button variant="secondary" icon="add" onClick={() => setCreating(true)}>
                      New work order
                    </Button>
                  }
                />
              }
            />
          </CardContent>
        </TabPanel>
        {(['open', 'in-progress', 'done', 'all'] as const)
          .filter((t) => t !== tab)
          .map((t) => (
            <TabPanel key={t} tabsId="work-orders" value={t} active={false}>
              {null}
            </TabPanel>
          ))}
      </Card>

      <WorkOrderModal open={creating} onClose={() => setCreating(false)} />
      <ConfirmDialog
        open={deleting !== null}
        title="Delete work order?"
        confirmLabel="Delete"
        confirmVariant="danger-primary"
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          const order = deleting;
          await api.deleteWorkOrder(order.id);
          setDeleting(null);
          toast.show({ title: 'Work order deleted', message: `${order.id} · ${order.title}`, type: 'information' });
        }}
      >
        {deleting && `${deleting.id} · ${deleting.title} will be removed. This can't be undone.`}
      </ConfirmDialog>
    </>
  );
}
