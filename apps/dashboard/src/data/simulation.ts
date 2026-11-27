/**
 * Mock-only: raises a new alarm now and then so the live parts of the dashboard (badges, toasts,
 * the alarm list) have something to react to. A real backend pushes alarms instead.
 */
import { db } from './db';
import type { Alarm, AlarmSeverity } from './types';

const events: Array<[string, AlarmSeverity, string]> = [
  ['C-104', 'caution', 'Jam sensor triggered'],
  ['R-201', 'warning', 'Joint 4 motor current high'],
  ['X-602', 'caution', 'Carton feed low'],
  ['U-403', 'warning', 'Flow below 20 l/min'],
  ['P-101', 'information', 'Tool change completed'],
  ['M-503', 'danger', 'Spindle vibration above limit'],
  ['O-401', 'caution', 'Exhaust fan speed low'],
  ['K-605', 'warning', 'Outlet pressure low'],
];

let counter = 0;

export function raiseSimulatedAlarm(): Alarm {
  const [assetId, severity, message] = events[counter % events.length]!;
  counter++;
  const asset = db.get().assets.find((a) => a.id === assetId)!;
  const alarm: Alarm = {
    id: `A-${9200 + counter}`,
    assetId,
    lineId: asset.lineId,
    severity,
    message,
    raisedAt: new Date().toISOString(),
    state: severity === 'information' ? 'acknowledged' : 'active',
    ...(severity === 'information' ? { acknowledgedBy: 'System', acknowledgedAt: new Date().toISOString() } : {}),
  };
  db.update((s) => ({ ...s, alarms: [alarm, ...s.alarms] }));
  return alarm;
}

/** Raises an alarm every `everyMs` (calling `onRaise` after each) until the returned function is called. */
export function startAlarmFeed(everyMs = 90_000, onRaise?: (alarm: Alarm) => void): () => void {
  const timer = window.setInterval(() => onRaise?.(raiseSimulatedAlarm()), everyMs);
  return () => window.clearInterval(timer);
}
