/**
 * Domain types for the plant operations dashboard. The UI and the services use these; only
 * src/data knows the values are mock data.
 */

export type TimeRange = '24h' | '7d' | '30d';

export type AssetStatus = 'running' | 'idle' | 'maintenance' | 'fault' | 'offline';

export type AssetType = 'Press' | 'Robot' | 'Conveyor' | 'CNC mill' | 'Oven' | 'Compressor' | 'Pump' | 'Packer';

export interface ProductionLine {
  id: string;
  name: string;
  /** What the line does, e.g. "Stamping". */
  process: string;
  /** Planned units per hour. */
  targetPerHour: number;
}

export interface Asset {
  id: string;
  name: string;
  type: AssetType;
  lineId: string;
  status: AssetStatus;
  /** % of planned time producing. */
  utilization: number;
  /** 0–100 condition score. */
  health: number;
  temperatureC: number;
  /** Temperature alarm limit. */
  temperatureLimitC: number;
  powerKw: number;
  runtimeHours: number;
  /** ISO date-time. */
  lastServiceAt: string;
  nextServiceAt: string;
  vendor: string;
  /** Controller firmware, e.g. "V3.2.1". */
  firmware: string;
  /** ISO date (yyyy-mm-dd) the asset went into service. */
  installedAt: string;
}

/** A file attached to an asset (manual, checklist, service report). */
export interface AssetDocument {
  id: string;
  assetId: string;
  title: string;
  fileName: string;
  /** File format shown to people, e.g. "PDF". */
  format: string;
  sizeBytes: number;
  /** ISO date-time of the last change. */
  updatedAt: string;
}

export type AlarmSeverity = 'critical' | 'danger' | 'warning' | 'caution' | 'information';
export type AlarmState = 'active' | 'acknowledged';

export interface Alarm {
  id: string;
  assetId: string;
  lineId: string;
  severity: AlarmSeverity;
  /** "Temperature above 65 °C" (object and condition; the time is separate). */
  message: string;
  raisedAt: string;
  state: AlarmState;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
}

export type WorkOrderStatus = 'open' | 'in-progress' | 'done';
export type WorkOrderPriority = 'low' | 'medium' | 'high';

export interface WorkOrder {
  id: string;
  title: string;
  assetId: string;
  priority: WorkOrderPriority;
  status: WorkOrderStatus;
  assigneeId: string;
  /** ISO date (yyyy-mm-dd). */
  dueDate: string;
  createdAt: string;
  description: string;
}

export interface Person {
  id: string;
  name: string;
  role: string;
}

export interface Site {
  name: string;
  timezone: string;
}

/** The lookups every screen needs, loaded once. */
export interface ReferenceData {
  site: Site;
  lines: ProductionLine[];
  people: Person[];
  currentUser: Person;
  assets: Array<Pick<Asset, 'id' | 'name' | 'type' | 'lineId'>>;
}

export interface NewWorkOrder {
  title: string;
  assetId: string;
  priority: WorkOrderPriority;
  assigneeId: string;
  dueDate: string;
  description: string;
}

/** One time bucket of plant output. */
export interface ProductionPoint {
  at: string;
  output: number;
  plan: number;
  /** Overall equipment effectiveness, %. */
  oee: number;
}

export interface EnergyPoint {
  at: string;
  /** kWh per line id. */
  byLine: Record<string, number>;
}

export interface DowntimeCause {
  id: string;
  label: string;
  minutes: number;
}

export interface TimeAllocation {
  running: number;
  idle: number;
  plannedStop: number;
  unplannedStop: number;
}

export interface OverviewData {
  range: TimeRange;
  production: ProductionPoint[];
  previous: { output: number; oee: number; energyKwh: number };
  energy: EnergyPoint[];
  downtime: DowntimeCause[];
  allocation: TimeAllocation;
  lineOutput: Array<{ lineId: string; output: number; plan: number }>;
}

export interface EnergyData {
  range: TimeRange;
  series: EnergyPoint[];
  previousKwh: number;
  peakKw: number;
  /** Average kW, [weekday 0=Mon][hour]. */
  loadByHour: number[][];
  topAssets: Array<{ assetId: string; kwh: number }>;
  pricePerKwh: number;
  co2KgPerKwh: number;
}

export interface AssetHistory {
  assetId: string;
  temperature: Array<{ at: string; value: number }>;
  power: Array<{ at: string; value: number }>;
}
