import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { useToast } from '@ixa/ui';
import { daysUntil, severityMeta } from '../lib/domain';
import { api } from '../services/api';
import { useActiveAlarms } from './useActiveAlarms';
import { useQuery } from './useQuery';
import { useSettings } from './useSettings';

/**
 * The notifications the user turned on in Settings:
 * - a toast for each newly raised alarm (critical/danger, and warning/caution separately);
 * - a maintenance reminder for work orders that are overdue or due today or tomorrow, once per
 *   visit and again when the setting is switched on.
 * Also keeps the live alarm feed running while live updates are on.
 */
export function useNotifications(): void {
  const [settings] = useSettings();
  const { alarms, data } = useActiveAlarms();
  const workOrders = useQuery(['work-orders'], () => api.getWorkOrders(), { enabled: settings.notifyMaintenance });
  const toast = useToast();
  const navigate = useNavigate();
  const seenAlarms = useRef<Set<string> | null>(null);
  const remindedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!settings.liveUpdates) return;
    return api.startLiveFeed();
  }, [settings.liveUpdates]);

  useEffect(() => {
    if (!data) return;
    // The first load is the baseline: only alarms raised after it pop up.
    if (seenAlarms.current === null) {
      seenAlarms.current = new Set(alarms.map((a) => a.id));
      return;
    }
    for (const alarm of alarms) {
      if (seenAlarms.current.has(alarm.id)) continue;
      seenAlarms.current.add(alarm.id);
      const urgent = alarm.severity === 'critical' || alarm.severity === 'danger';
      if (!(urgent ? settings.notifyCritical : settings.notifyWarnings)) continue;
      toast.show({
        title: `${severityMeta[alarm.severity].label} alarm`,
        message: `${alarm.assetId} · ${alarm.message}`,
        type: alarm.severity,
        duration: urgent ? 0 : 6000,
        action: { label: 'View alarm', onClick: () => navigate(`/alarms?focus=${alarm.id}`) },
      });
    }
  }, [alarms, data, settings.notifyCritical, settings.notifyWarnings, toast, navigate]);

  useEffect(() => {
    if (!settings.notifyMaintenance) {
      remindedFor.current = null;
      return;
    }
    const orders = workOrders.data;
    if (!orders || remindedFor.current !== null) return;
    const due = orders.filter((w) => w.status !== 'done' && daysUntil(w.dueDate) <= 1);
    remindedFor.current = 'shown';
    if (due.length === 0) return;
    const overdue = due.filter((w) => daysUntil(w.dueDate) < 0).length;
    toast.show({
      title: 'Maintenance reminder',
      message:
        overdue > 0
          ? `${overdue} overdue and ${due.length - overdue} due by tomorrow.`
          : `${due.length} work ${due.length === 1 ? 'order is' : 'orders are'} due by tomorrow.`,
      type: overdue > 0 ? 'warning' : 'information',
      duration: 8000,
      action: { label: 'View work orders', onClick: () => navigate('/maintenance') },
    });
  }, [settings.notifyMaintenance, workOrders.data, toast, navigate]);
}
