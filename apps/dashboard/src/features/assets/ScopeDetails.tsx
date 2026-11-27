import { Group, GroupItem, KeyValueList, LinkButton, Pill, Skeleton, Text, formatNumber } from '@ixa/ui';
import type { Asset, AssetStatus } from '../../data/types';
import { useReferenceData } from '../../hooks/useReferenceData';
import { assetStatusMeta, assetStatusOrder, formatKw } from '../../lib/domain';
import styles from './Assets.module.css';

interface ScopeDetailsProps {
  /** Every asset (live); the summary counts the ones on the lines in scope. */
  assets: Asset[] | undefined;
  /** The lines in scope; empty for the whole plant. */
  lineIds: string[];
  statuses: AssetStatus[];
  onStatusesChange: (statuses: AssetStatus[]) => void;
}

/**
 * Details of the plant or line chosen in the hierarchy, while no asset is open: headline facts,
 * and the assets by status as a group whose items filter the table.
 */
export function ScopeDetails({ assets, lineIds, statuses, onStatusesChange }: ScopeDetailsProps) {
  const { site, lines } = useReferenceData();
  if (!assets) {
    return (
      <div className={styles.details} aria-busy="true">
        <Skeleton height={24} width="60%" />
        <Skeleton shape="rect" height={160} />
      </div>
    );
  }

  const scoped = lineIds.length ? assets.filter((a) => lineIds.includes(a.lineId)) : assets;
  const line = lineIds.length === 1 ? lines.find((l) => l.id === lineIds[0]) : undefined;
  const title = line ? line.name : lineIds.length > 1 ? `${lineIds.length} lines` : site.name;
  const subtitle = line ? line.process : lineIds.length > 1 ? lines.filter((l) => lineIds.includes(l.id)).map((l) => l.name).join(', ') : `${lines.length} production lines`;
  const count = (status: AssetStatus) => scoped.filter((a) => a.status === status).length;
  const faults = count('fault');
  const average = scoped.length ? scoped.reduce((sum, a) => sum + a.utilization, 0) / scoped.length : 0;
  const lineParam = lineIds.length ? `lines=${lineIds.join(',')}&` : '';

  return (
    <div className={styles.details}>
      <div className={styles.detailsTitle}>
        <h2 className={styles.detailsName}>{title}</h2>
        {faults > 0 && (
          <Pill variant="danger" outline icon="alarm">
            {faults === 1 ? '1 fault' : `${faults} faults`}
          </Pill>
        )}
      </div>
      <Text tone="secondary">{subtitle}</Text>

      <KeyValueList
        striped
        items={[
          { label: 'Assets', value: formatNumber(scoped.length) },
          { label: 'Running', value: `${count('running')} of ${scoped.length}` },
          { label: 'Average utilization', value: `${formatNumber(average, { decimals: 1 })} %` },
          { label: 'Power now', value: formatKw(scoped.reduce((sum, a) => sum + a.powerKw, 0)) },
          ...(line ? [{ label: 'Planned output', value: `${formatNumber(line.targetPerHour)} units/h` }] : []),
        ]}
      />

      <Group
        header="Assets by status"
        subHeader="Choose one to filter the table"
        fill
        defaultExpanded
        suppressHeaderSelection
        index={statuses.length === 1 ? assetStatusOrder.indexOf(statuses[0]!) : null}
        onIndexChange={(index) => onStatusesChange(index === null ? [] : [assetStatusOrder[index]!])}
      >
        {assetStatusOrder.map((status) => (
          <GroupItem key={status} icon={assetStatusMeta[status].icon} text={assetStatusMeta[status].label} secondaryText={formatNumber(count(status))} />
        ))}
      </Group>

      <LinkButton href={`/alarms?${lineParam}tab=active`}>{line ? `Active alarms on ${line.name}` : 'Active alarms'}</LinkButton>
      <Text tone="secondary" variant="body-sm">
        Choose an asset in the table or the hierarchy to see its signals and documents.
      </Text>
    </div>
  );
}
