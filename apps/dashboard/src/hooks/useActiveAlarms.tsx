import { createContext, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';
import type { Alarm } from '../data/types';
import { severityMeta } from '../lib/domain';
import { api } from '../services/api';
import { useQuery } from './useQuery';
import type { QueryResult } from './useQuery';
import { useSettings } from './useSettings';

type ActiveAlarms = QueryResult<Alarm[]> & { alarms: Alarm[] };

const ActiveAlarmsContext = createContext<ActiveAlarms | null>(null);

/**
 * Loads the active (unacknowledged) alarms once for the whole app: header badge, navigation,
 * notifications and the overview all read the same list.
 */
export function ActiveAlarmsProvider({ children }: { children: ReactNode }) {
  const [settings] = useSettings();
  const query = useQuery(['alarms', 'active'], () => api.getAlarms({ state: 'active' }), {
    refreshMs: settings.liveUpdates ? settings.refreshSeconds * 1000 : undefined,
  });
  const alarms = useMemo(
    () =>
      [...(query.data ?? [])].sort(
        (a, b) => severityMeta[b.severity].rank - severityMeta[a.severity].rank || +new Date(b.raisedAt) - +new Date(a.raisedAt),
      ),
    [query.data],
  );
  const value = useMemo(() => ({ ...query, alarms }), [query, alarms]);
  return <ActiveAlarmsContext.Provider value={value}>{children}</ActiveAlarmsContext.Provider>;
}

/** Active alarms, most severe and newest first. */
export function useActiveAlarms(): ActiveAlarms {
  const context = useContext(ActiveAlarmsContext);
  if (!context) throw new Error('useActiveAlarms must be used inside <ActiveAlarmsProvider>.');
  return context;
}
