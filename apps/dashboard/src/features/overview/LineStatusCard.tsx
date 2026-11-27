import { Card, CardContent, CardHeader, ProgressBar, Skeleton, Stack, StatusLabel, formatNumber } from '@ixa/ui';
import type { Asset, AssetStatus, OverviewData } from '../../data/types';
import { useQuery } from '../../hooks/useQuery';
import { useReferenceData } from '../../hooks/useReferenceData';
import { assetStatusMeta, targetStatus } from '../../lib/domain';
import { api } from '../../services/api';
import styles from './Overview.module.css';

/** The worst asset status decides the line status. */
const severity: AssetStatus[] = ['fault', 'offline', 'maintenance', 'idle', 'running'];

function lineStatus(assets: Asset[], lineId: string): AssetStatus {
  const statuses = assets.filter((a) => a.lineId === lineId).map((a) => a.status);
  return severity.find((s) => statuses.includes(s)) ?? 'running';
}

/** Each line's state and its output against plan. */
export function LineStatusCard({ data, lineIds }: { data: OverviewData | undefined; lineIds: string[] }) {
  const { lines } = useReferenceData();
  const assets = useQuery(['assets'], () => api.getAssets()).data ?? [];
  const shown = lines.filter((l) => !lineIds.length || lineIds.includes(l.id));
  return (
    <Card fill>
      <CardHeader title="Line status" subtitle="Output against plan in the selected range" />
      <CardContent>
        <Stack gap={60} as="ul" className={styles.plainList}>
          {shown.map((line) => {
            const out = data?.lineOutput.find((o) => o.lineId === line.id);
            const status = lineStatus(assets, line.id);
            const ratio = out ? out.output / Math.max(1, out.plan) : 0;
            return (
              <li key={line.id} className={styles.lineRow}>
                <div className={styles.lineHead}>
                  <span className="typography-body-sbold">
                    {line.name} <span className={styles.muted}>· {line.process}</span>
                  </span>
                  <StatusLabel status={assetStatusMeta[status].status} size="sm">
                    {status === 'running' ? 'All running' : `${assetStatusMeta[status].label} on line`}
                  </StatusLabel>
                </div>
                {out ? (
                  <ProgressBar
                    aria-label={`${line.name} output against plan`}
                    value={Math.min(ratio * 100, 100)}
                    status={targetStatus(ratio)}
                    size="sm"
                    valueText={`${formatNumber(out.output)} / ${formatNumber(out.plan)} units · ${formatNumber(ratio * 100, { maxDecimals: 0 })} %`}
                  />
                ) : (
                  <Skeleton height={20} />
                )}
              </li>
            );
          })}
        </Stack>
      </CardContent>
    </Card>
  );
}
