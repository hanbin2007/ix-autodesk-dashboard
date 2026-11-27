import { useState } from 'react';
import {
  Button,
  EmptyState,
  EventList,
  EventListItem,
  Group,
  GroupContextMenu,
  GroupItem,
  Icon,
  KeyValueList,
  LineChart,
  LinkButton,
  Pill,
  Skeleton,
  Text,
  formatDate,
  formatNumber,
  formatRelative,
  formatTime,
} from '@ixa/ui';
import type { Asset, AssetHistory } from '../../data/types';
import { useQuery } from '../../hooks/useQuery';
import { useReferenceData } from '../../hooks/useReferenceData';
import { useSettings } from '../../hooks/useSettings';
import { downloadCsv } from '../../lib/csv';
import { assetStatusMeta, formatKw, formatTemperature, severityMeta, toUnit } from '../../lib/domain';
import { api } from '../../services/api';
import { AssetDocuments } from './AssetDocuments';
import styles from './Assets.module.css';

interface AssetDetailsProps {
  assetId: string;
  onPlanMaintenance: (assetId: string) => void;
  /** The heading level of the asset name (2 in the pane, where the page title is the h1). */
  headingLevel?: 2 | 3;
  /** The drawer shows the name in its own title. */
  hideTitle?: boolean;
}

/** Signals with a 24-hour history get a trend; the others only show their value. */
const TREND_SIGNALS = ['temperature', 'power'] as const;
type TrendSignal = (typeof TREND_SIGNALS)[number];

/**
 * One asset, as in the iX reference details pane: name with its status pill, a striped list of
 * facts, the live signals as a group (pick one for its 24-hour trend), recent alarms, the
 * documents, and "Plan maintenance".
 */
export function AssetDetails({ assetId, onPlanMaintenance, headingLevel = 2, hideTitle = false }: AssetDetailsProps) {
  const [settings] = useSettings();
  const unit = settings.temperatureUnit;
  const { lineLabel } = useReferenceData();
  const asset = useQuery(['asset', assetId], () => api.getAsset(assetId));
  const history = useQuery(['asset-history', assetId], () => api.getAssetHistory(assetId));
  const alarms = useQuery(['asset-alarms', assetId], () => api.getAlarms({ assetId }));
  const [signalIndex, setSignalIndex] = useState<number | null>(0);

  const a = asset.data?.id === assetId ? asset.data : undefined;
  const h = history.data?.assetId === assetId ? history.data : undefined;
  const recent = alarms.data?.every((alarm) => alarm.assetId === assetId) ? alarms.data : undefined;

  if (asset.data === null && !asset.isPreviousData) {
    return <EmptyState layout="compact" icon="question" title="Asset not found" description={`There is no asset with the id ${assetId}.`} />;
  }
  if (!a) {
    return (
      <div className={styles.details} aria-busy="true">
        <Skeleton height={24} width="60%" />
        <Skeleton shape="rect" height={180} />
        <Skeleton shape="rect" height={220} />
      </div>
    );
  }

  const meta = assetStatusMeta[a.status];
  const overLimit = a.temperatureC > a.temperatureLimitC;
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  const Subheading = headingLevel === 2 ? 'h3' : 'h4';
  const signal: TrendSignal | undefined = signalIndex !== null ? TREND_SIGNALS[signalIndex] : undefined;

  const exportReadings = () => {
    if (!h) return;
    downloadCsv(
      `${a.id}-readings-24h.csv`,
      ['Time', 'Temperature (°C)', 'Power (kW)'],
      h.temperature.map((t, i) => [t.at, t.value, h.power[i]?.value ?? '']),
    );
  };

  return (
    <div className={styles.details}>
      {!hideTitle && (
        <div className={styles.detailsTitle}>
          <Heading className={styles.detailsName}>{a.name}</Heading>
          <Pill variant={meta.status} outline icon={meta.icon}>
            {meta.label}
          </Pill>
        </div>
      )}

      <KeyValueList
        striped
        items={[
          { label: 'Id', value: a.id },
          { label: 'Type', value: a.type },
          { label: 'Line', value: lineLabel(a.lineId) },
          { label: 'Vendor', value: a.vendor },
          { label: 'Firmware', value: a.firmware },
          { label: 'Installed', value: formatDate(new Date(`${a.installedAt}T00:00:00`), { year: true }) },
          { label: 'Runtime', value: `${formatNumber(a.runtimeHours)} h` },
          { label: 'Next service', value: formatDate(new Date(a.nextServiceAt), { year: true }) },
        ]}
      />

      <Group
        header="Signals"
        subHeader="4 signals · now"
        fill
        defaultExpanded
        suppressHeaderSelection
        index={signalIndex}
        onIndexChange={setSignalIndex}
      >
        {/* As in the iX reference pane, the group's menu is its first row, at the end. */}
        <GroupContextMenu
          label="Signal actions"
          items={[
            { id: 'export', label: 'Export readings (CSV)', icon: 'export', onSelect: exportReadings, disabled: !h },
            { id: 'energy', label: `Energy of ${lineLabel(a.lineId)}`, icon: 'electrical-energy', href: `/energy?lines=${a.lineId}` },
          ]}
        />
        <GroupItem
          icon="thermometer"
          text="Temperature"
          secondaryText={
            overLimit ? (
              <span className={styles.overLimit}>
                <Icon name="warning" size="sm" />
                {formatTemperature(a.temperatureC, unit)} · over limit
              </span>
            ) : (
              formatTemperature(a.temperatureC, unit)
            )
          }
          aria-label={`Temperature ${formatTemperature(a.temperatureC, unit)}${overLimit ? ', over the limit' : ''}. Show the 24-hour trend.`}
        />
        <GroupItem
          icon="electrical-energy"
          text="Power"
          secondaryText={formatKw(a.powerKw)}
          aria-label={`Power ${formatKw(a.powerKw)}. Show the 24-hour trend.`}
        />
        <GroupItem icon="gauge" text="Utilization" secondaryText={`${formatNumber(a.utilization, { decimals: 1 })} %`} suppressSelection />
        <GroupItem icon="health" text="Health score" secondaryText={`${a.health} / 100`} suppressSelection />
      </Group>

      {signal && <SignalTrend asset={a} history={h} signal={signal} unit={unit} />}

      <section className={styles.detailsSection} aria-labelledby={`${a.id}-alarms`}>
        <Subheading id={`${a.id}-alarms`} className={styles.detailsSubheading}>
          Recent alarms
        </Subheading>
        {!recent ? (
          <Skeleton shape="rect" height={96} />
        ) : recent.length === 0 ? (
          <Text tone="secondary">No alarms in the last 7 days.</Text>
        ) : (
          <EventList itemHeight="auto" compact>
            {recent.slice(0, 3).map((alarm) => (
              <EventListItem key={alarm.id} status={severityMeta[alarm.severity].status}>
                <div className={styles.eventRow}>
                  <span>{alarm.message}</span>
                  <span className={styles.muted}>
                    {severityMeta[alarm.severity].label} · {formatRelative(new Date(alarm.raisedAt))}
                    {alarm.state === 'active' ? ' · Active' : ''}
                  </span>
                </div>
              </EventListItem>
            ))}
          </EventList>
        )}
        <LinkButton href={`/alarms?asset=${a.id}&tab=all`}>Show all alarms</LinkButton>
      </section>

      <section className={styles.detailsSection} aria-labelledby={`${a.id}-documents`}>
        <Subheading id={`${a.id}-documents`} className={styles.detailsSubheading}>
          Documents
        </Subheading>
        <AssetDocuments assetId={a.id} />
      </section>

      <Button variant="secondary" icon="maintenance" fullWidth onClick={() => onPlanMaintenance(a.id)}>
        Plan maintenance
      </Button>
    </div>
  );
}

function SignalTrend({ asset, history, signal, unit }: { asset: Asset; history: AssetHistory | undefined; signal: TrendSignal; unit: 'C' | 'F' }) {
  if (!history) return <Skeleton shape="rect" height={176} />;
  const temperature = signal === 'temperature';
  const points = temperature ? history.temperature : history.power;
  const values = points.map((p) => (temperature ? toUnit(p.value, unit) : p.value));
  const label = temperature ? 'Temperature' : 'Power';

  return (
    <figure className={styles.trend}>
      <figcaption className={styles.muted}>{label}, last 24 hours</figcaption>
      <LineChart
        aria-label={`${asset.name} ${label.toLowerCase()} over the last 24 hours`}
        categories={points.map((p) => formatTime(new Date(p.at)))}
        series={[{ id: signal, label, values }]}
        referenceLines={
          temperature ? [{ value: toUnit(asset.temperatureLimitC, unit), label: `Limit ${formatTemperature(asset.temperatureLimitC, unit)}` }] : undefined
        }
        valueFormat={(v) => (temperature ? `${formatNumber(v, { decimals: 1 })} °${unit}` : formatKw(v))}
        yMin={temperature ? Math.floor(Math.min(...values) * 0.9) : 0}
        height={160}
        area
      />
    </figure>
  );
}
