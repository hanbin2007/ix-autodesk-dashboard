import { Icon, ProgressBar, StatusLabel, formatDate } from '@ixa/ui';
import type { TableColumn } from '@ixa/ui';
import type { Asset } from '../../data/types';
import { assetStatusMeta, assetStatusOrder, daysUntil, formatKw, formatTemperature } from '../../lib/domain';
import styles from './Assets.module.css';

/** Table columns for the asset list. The temperature unit comes from the user's settings. */
export function assetColumns(unit: 'C' | 'F', lineLabel: (id: string) => string): TableColumn<Asset>[] {
  return [
    {
      key: 'name',
      header: 'Asset',
      sortValue: (a) => a.name,
      minWidth: 200,
      render: (a) => (
        <div className={styles.cellStack}>
          <span className="typography-body-sbold">{a.name}</span>
          <span className={styles.muted}>
            {a.id} · {a.type}
          </span>
        </div>
      ),
    },
    {
      key: 'line',
      header: 'Line',
      sortValue: (a) => a.lineId,
      hideBelow: 'md',
      render: (a) => lineLabel(a.lineId),
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (a) => assetStatusOrder.indexOf(a.status),
      render: (a) => <StatusLabel status={assetStatusMeta[a.status].status}>{assetStatusMeta[a.status].label}</StatusLabel>,
    },
    {
      key: 'utilization',
      header: 'Utilization',
      numeric: true,
      sortValue: (a) => a.utilization,
      minWidth: 140,
      render: (a) => (
        <ProgressBar
          aria-label={`${a.name} utilization`}
          value={a.utilization}
          size="sm"
          status={a.utilization >= 70 ? 'accent' : 'neutral'}
          valueText={`${Math.round(a.utilization)} %`}
        />
      ),
    },
    {
      key: 'temperature',
      header: 'Temperature',
      numeric: true,
      sortValue: (a) => a.temperatureC,
      hideBelow: 'lg',
      render: (a) => {
        const over = a.temperatureC > a.temperatureLimitC;
        return (
          <span className={over ? styles.overLimit : undefined}>
            {over && <Icon name="warning" size="sm" tone="danger" />}
            {formatTemperature(a.temperatureC, unit)}
            {over && <span className={styles.overLimitText}>Above limit</span>}
          </span>
        );
      },
    },
    { key: 'power', header: 'Power', numeric: true, sortValue: (a) => a.powerKw, hideBelow: 'lg', render: (a) => formatKw(a.powerKw) },
    { key: 'health', header: 'Health', numeric: true, sortValue: (a) => a.health, hideBelow: 'xl', render: (a) => `${a.health} / 100` },
    {
      key: 'nextService',
      header: 'Next service',
      align: 'end',
      sortValue: (a) => a.nextServiceAt,
      hideBelow: 'md',
      render: (a) => {
        const days = daysUntil(a.nextServiceAt);
        return days < 0 ? (
          <span className={styles.danger}>{-days} d overdue</span>
        ) : (
          <span>
            {formatDate(new Date(a.nextServiceAt))} <span className={styles.muted}>· {days === 0 ? 'today' : `in ${days} d`}</span>
          </span>
        );
      },
    },
  ];
}
