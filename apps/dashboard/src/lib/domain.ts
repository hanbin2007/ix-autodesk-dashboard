/**
 * How domain values map to the design system: status words, status colors and units.
 * One place, so every screen says "Fault" and shows the danger icon the same way.
 */
import { formatNumber } from '@ixa/ui';
import type { BadgeProps, IconName, Status } from '@ixa/ui';
import type { AlarmSeverity, AssetStatus, WorkOrderPriority, WorkOrderStatus } from '../data/types';

export const assetStatusMeta: Record<AssetStatus, { label: string; status: Status; icon: IconName }> = {
  running: { label: 'Running', status: 'success', icon: 'success' },
  idle: { label: 'Idle', status: 'neutral', icon: 'standby' },
  maintenance: { label: 'Maintenance', status: 'information', icon: 'maintenance' },
  fault: { label: 'Fault', status: 'danger', icon: 'alarm' },
  offline: { label: 'Offline', status: 'warning', icon: 'shutdown' },
};

export const assetStatusOrder: AssetStatus[] = ['running', 'idle', 'maintenance', 'fault', 'offline'];

export const severityMeta: Record<AlarmSeverity, { label: string; status: Status; rank: number }> = {
  critical: { label: 'Critical', status: 'critical', rank: 5 },
  danger: { label: 'Danger', status: 'danger', rank: 4 },
  warning: { label: 'Warning', status: 'warning', rank: 3 },
  caution: { label: 'Caution', status: 'caution', rank: 2 },
  information: { label: 'Information', status: 'information', rank: 1 },
};

/** Most severe first. */
export const severityOrder: AlarmSeverity[] = ['critical', 'danger', 'warning', 'caution', 'information'];

export const workOrderStatusMeta: Record<WorkOrderStatus, { label: string; status: Status }> = {
  open: { label: 'Open', status: 'neutral' },
  'in-progress': { label: 'In progress', status: 'information' },
  done: { label: 'Done', status: 'success' },
};

export const priorityMeta: Record<WorkOrderPriority, { label: string; variant: BadgeProps['variant']; rank: number }> = {
  high: { label: 'High', variant: 'danger', rank: 3 },
  medium: { label: 'Medium', variant: 'caution', rank: 2 },
  low: { label: 'Low', variant: 'neutral', rank: 1 },
};

export function formatTemperature(celsius: number, unit: 'C' | 'F'): string {
  const value = unit === 'C' ? celsius : (celsius * 9) / 5 + 32;
  return `${formatNumber(value, { decimals: 1 })} °${unit}`;
}

export function toUnit(celsius: number, unit: 'C' | 'F'): number {
  return unit === 'C' ? celsius : (celsius * 9) / 5 + 32;
}

export const formatKw = (kw: number) => `${formatNumber(kw, { decimals: 1 })} kW`;

export function formatEnergy(kwh: number): string {
  return kwh >= 10_000 ? `${formatNumber(kwh / 1000, { decimals: 1 })} MWh` : `${formatNumber(kwh, { maxDecimals: 0 })} kWh`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** A status for a ratio against target: ≥ 95 % success, ≥ 85 % caution, else danger. */
export function targetStatus(ratio: number): 'success' | 'caution' | 'danger' {
  return ratio >= 0.95 ? 'success' : ratio >= 0.85 ? 'caution' : 'danger';
}

/** OEE bands: world-class ≥ 85 %, typical ≥ 65 %. */
export function oeeState(oee: number): 'success' | 'caution' | 'warning' {
  return oee >= 85 ? 'success' : oee >= 65 ? 'caution' : 'warning';
}

/** Calendar days from today to a date (yyyy-mm-dd or ISO time): 0 today, negative when past. */
export function daysUntil(isoDate: string, now = Date.now()): number {
  const due = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate);
  due.setHours(0, 0, 0, 0);
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  return Math.round((due.getTime() - start.getTime()) / 86_400_000);
}
