import { Card, CardContent, EmptyState, Grid, KeyValueList, ProgressBar, Skeleton, StatusLabel } from '@ixa/ui';
import type { Asset } from '../../data/types';
import { useReferenceData } from '../../hooks/useReferenceData';
import { assetStatusMeta, formatKw, formatTemperature } from '../../lib/domain';
import styles from './Assets.module.css';

interface AssetTilesProps {
  assets: Asset[];
  loading: boolean;
  unit: 'C' | 'F';
  onOpen: (assetId: string) => void;
}

/** The asset list as equal-size cards, for scanning by eye. */
export function AssetTiles({ assets, loading, unit, onOpen }: AssetTilesProps) {
  const { lineName } = useReferenceData();
  if (loading) {
    return (
      <Grid minColumnWidth={260} gap={60}>
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} shape="rect" height={180} />
        ))}
      </Grid>
    );
  }
  if (assets.length === 0) {
    return (
      <Card>
        <EmptyState icon="search" title="No assets match" description="Try another name, or clear the filters." />
      </Card>
    );
  }
  return (
    <Grid minColumnWidth={260} gap={60} as="ul" aria-label="Assets">
      {assets.map((asset) => {
        return (
          <Card key={asset.id} as="li" onClick={() => onOpen(asset.id)} aria-label={`${asset.name}, ${assetStatusMeta[asset.status].label}`}>
            <CardContent className={styles.tile}>
              <div className={styles.tileHead}>
                <div className={styles.cellStack}>
                  <span className="typography-body-sbold">{asset.name}</span>
                  <span className={styles.muted}>
                    {asset.id} · {lineName(asset.lineId)}
                  </span>
                </div>
                <StatusLabel status={assetStatusMeta[asset.status].status} size="sm">
                  {assetStatusMeta[asset.status].label}
                </StatusLabel>
              </div>
              <ProgressBar
                label="Utilization"
                value={asset.utilization}
                valueText={`${Math.round(asset.utilization)} %`}
                size="sm"
                status={asset.utilization >= 70 ? 'accent' : 'neutral'}
              />
              <KeyValueList
                layout="grid"
                columns={2}
                items={[
                  { label: 'Temperature', value: formatTemperature(asset.temperatureC, unit) },
                  { label: 'Power', value: formatKw(asset.powerKw) },
                ]}
              />
            </CardContent>
          </Card>
        );
      })}
    </Grid>
  );
}
