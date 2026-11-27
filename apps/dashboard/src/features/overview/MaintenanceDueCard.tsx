import { Badge, Card, CardContent, CardHeader, EmptyState, LinkButton, Skeleton, Table, formatDate } from '@ixa/ui';
import type { TableColumn } from '@ixa/ui';
import type { WorkOrder } from '../../data/types';
import { useQuery } from '../../hooks/useQuery';
import { useReferenceData } from '../../hooks/useReferenceData';
import type { Reference } from '../../hooks/useReferenceData';
import { daysUntil, priorityMeta } from '../../lib/domain';
import { api } from '../../services/api';
import styles from './Overview.module.css';

const columnsFor = (ref: Reference): TableColumn<WorkOrder>[] => [
  {
    key: 'title',
    header: 'Work order',
    render: (w) => (
      <div className={styles.cellStack}>
        <span>{w.title}</span>
        <span className={styles.muted}>
          {w.id} · {w.assetId}
        </span>
      </div>
    ),
  },
  {
    key: 'priority',
    header: 'Priority',
    render: (w) => (
      <Badge type="label" variant={priorityMeta[w.priority].variant} appearance="subtle">
        {priorityMeta[w.priority].label}
      </Badge>
    ),
  },
  { key: 'assignee', header: 'Assignee', render: (w) => ref.personName(w.assigneeId), hideBelow: 'md' },
  {
    key: 'due',
    header: 'Due',
    align: 'end',
    render: (w) => {
      const days = daysUntil(w.dueDate);
      return (
        <span className={days < 0 ? styles.overdue : undefined}>
          {days < 0 ? `${-days} d overdue` : days === 0 ? 'Today' : formatDate(new Date(`${w.dueDate}T12:00:00`))}
        </span>
      );
    },
  },
];

/** Open work orders on the shown lines, soonest due first. */
export function MaintenanceDueCard({ lineIds }: { lineIds: string[] }) {
  const ref = useReferenceData();
  const { data } = useQuery(['work-orders'], () => api.getWorkOrders());
  const lineOf = (assetId: string) => ref.assets.find((a) => a.id === assetId)?.lineId;
  const columns = columnsFor(ref);
  const due = (data ?? [])
    .filter((w) => w.status !== 'done')
    .filter((w) => !lineIds.length || lineIds.includes(lineOf(w.assetId) ?? ''))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 5);
  return (
    <Card fill>
      <CardHeader
        title="Maintenance due"
        subtitle="Open and in-progress work orders"
      />
      <CardContent>
        {!data ? (
          <Skeleton shape="rect" height={200} />
        ) : (
          <Table
            caption="Maintenance due"
            columns={columns}
            rows={due}
            rowKey={(w) => w.id}
            density="compact"
            emptyState={<EmptyState layout="compact" icon="success" title="Nothing due" description="No open work orders on these lines." />}
          />
        )}
        <div className={styles.cardLink}>
          <LinkButton href="/maintenance">Show all work orders</LinkButton>
        </div>
      </CardContent>
    </Card>
  );
}
