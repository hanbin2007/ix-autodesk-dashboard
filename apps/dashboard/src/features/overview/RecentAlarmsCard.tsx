import { useState } from 'react';
import { Link } from 'react-router';
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  EmptyState,
  EventList,
  EventListItem,
  IconButton,
  LinkButton,
  formatTime,
  useToast,
} from '@ixa/ui';
import type { Alarm } from '../../data/types';
import { useReferenceData } from '../../hooks/useReferenceData';
import { severityMeta } from '../../lib/domain';
import { api } from '../../services/api';
import styles from './Overview.module.css';

/**
 * The most urgent active alarms, as iX's "alarms and events" card: a status edge per row, the
 * open count as a pill, acknowledge buttons, and a link to the full list.
 */
export function RecentAlarmsCard({ alarms }: { alarms: Alarm[] }) {
  const { lineName } = useReferenceData();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  const acknowledge = async (alarm: Alarm) => {
    setBusy(alarm.id);
    try {
      await api.acknowledgeAlarms([alarm.id]);
      toast.show({ title: 'Alarm acknowledged', message: `${alarm.assetId} · ${alarm.message}`, type: 'success' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card fill>
      <CardHeader
        title="Active alarms"
        subtitle="Most severe first"
        actions={
          alarms.length > 0 && (
            <Badge type="label" variant="danger" outline icon="alarm">
              {`${alarms.length} open`}
            </Badge>
          )
        }
      />
      <CardContent>
        {alarms.length === 0 ? (
          <EmptyState layout="compact" icon="success" title="No active alarms" description="Every alarm is acknowledged." />
        ) : (
          <EventList itemHeight="auto">
            {alarms.slice(0, 5).map((alarm) => (
              <EventListItem key={alarm.id} status={severityMeta[alarm.severity].status}>
                <div className={styles.event}>
                  <div className={styles.eventMain}>
                    <Link to={`/alarms?focus=${alarm.id}`} className={styles.eventTitle}>
                      {alarm.assetId} · {alarm.message}
                    </Link>
                    <span className={styles.eventMeta}>
                      {severityMeta[alarm.severity].label} · {lineName(alarm.lineId)} · {formatTime(new Date(alarm.raisedAt))}
                    </span>
                  </div>
                  <IconButton
                    icon="check"
                    label={`Acknowledge ${alarm.assetId}: ${alarm.message}`}
                    variant="tertiary"
                    loading={busy === alarm.id}
                    onClick={() => void acknowledge(alarm)}
                  />
                </div>
              </EventListItem>
            ))}
          </EventList>
        )}
        <div className={styles.cardLink}>
          <LinkButton href="/alarms">Show all alarms</LinkButton>
        </div>
      </CardContent>
    </Card>
  );
}
