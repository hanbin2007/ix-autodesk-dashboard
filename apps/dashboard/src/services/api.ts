/**
 * The data API the screens use. Every function is async and returns plain data, like an HTTP
 * client would, and every write calls `notifyChange()` so open screens refresh. Today it reads the
 * mock backend in src/data; to connect a real backend, replace the bodies here with fetch calls,
 * keep the signatures, and nothing else in the app has to change.
 */
import { db } from '../data/db';
import { assetDocuments } from '../data/documents';
import { SITE, currentUser, iso, isoDate, lines, people } from '../data/fixtures';
import { assetHistory, energyData, overviewData } from '../data/series';
import { startAlarmFeed } from '../data/simulation';
import type {
  Alarm,
  AlarmSeverity,
  Asset,
  AssetDocument,
  AssetHistory,
  AssetStatus,
  EnergyData,
  NewWorkOrder,
  OverviewData,
  ReferenceData,
  TimeRange,
  WorkOrder,
  WorkOrderStatus,
} from '../data/types';
import { notifyChange } from './changes';

/** Simulated network latency, ms. Set to 0 in tests. */
export const apiConfig = { latency: [120, 380] as [number, number] };

async function respond<T>(produce: () => T): Promise<T> {
  const [min, max] = apiConfig.latency;
  if (max > 0) await new Promise((resolve) => setTimeout(resolve, min + Math.random() * (max - min)));
  return structuredClone(produce());
}

/** Known line ids only, without duplicates; empty or unknown-only means every line. */
export function scopeLines(lineIds?: readonly string[]): string[] {
  const known = new Set(lines.map((l) => l.id));
  const valid = [...new Set(lineIds ?? [])].filter((id) => known.has(id));
  return valid.length > 0 ? valid : lines.map((l) => l.id);
}

function mutate(change: Parameters<typeof db.update>[0]): void {
  db.update(change);
  notifyChange();
}

export const api = {
  /** Site, lines, people, the asset list and the signed-in user: the lookups every screen needs. */
  getReferenceData: (): Promise<ReferenceData> =>
    respond(() => ({
      site: SITE,
      lines,
      people,
      currentUser,
      assets: db.get().assets.map(({ id, name, type, lineId }) => ({ id, name, type, lineId })),
    })),

  getOverview: (range: TimeRange, lineIds?: string[]): Promise<OverviewData> =>
    respond(() => overviewData(range, scopeLines(lineIds), Date.now())),

  getEnergy: (range: TimeRange, lineIds?: string[]): Promise<EnergyData> =>
    respond(() => energyData(range, scopeLines(lineIds), Date.now())),

  getAssets: (filter: { query?: string; lineIds?: string[]; statuses?: AssetStatus[] } = {}): Promise<Asset[]> => {
    const q = filter.query?.trim().toLowerCase();
    return respond(() =>
      db
        .get()
        .assets.filter((a) => !filter.lineIds?.length || filter.lineIds.includes(a.lineId))
        .filter((a) => !filter.statuses?.length || filter.statuses.includes(a.status))
        .filter((a) => !q || a.name.toLowerCase().includes(q) || a.id.toLowerCase().includes(q) || a.type.toLowerCase().includes(q)),
    );
  },

  getAsset: (id: string): Promise<Asset | null> => respond(() => db.get().assets.find((a) => a.id === id) ?? null),

  getAssetHistory: (id: string): Promise<AssetHistory> => respond(() => assetHistory(id, Date.now())),

  /** The documents attached to an asset (empty for an unknown asset). */
  getAssetDocuments: (assetId: string): Promise<AssetDocument[]> =>
    respond(() => {
      const asset = db.get().assets.find((a) => a.id === assetId);
      return asset ? assetDocuments(asset).map((d) => d.document) : [];
    }),

  /** One document's file. Rejects an unknown asset or document. */
  getAssetDocumentFile: async (assetId: string, documentId: string): Promise<Blob> => {
    const file = await respond(() => {
      const asset = db.get().assets.find((a) => a.id === assetId);
      return (asset && assetDocuments(asset).find((d) => d.document.id === documentId)) || null;
    });
    if (!file) throw new Error(`Unknown document ${assetId}/${documentId}`);
    return new Blob([file.bytes], { type: 'application/pdf' });
  },

  getAlarms: (
    filter: { state?: Alarm['state']; severities?: AlarmSeverity[]; lineIds?: string[]; assetId?: string; query?: string } = {},
  ): Promise<Alarm[]> => {
    const q = filter.query?.trim().toLowerCase();
    return respond(() =>
      db
        .get()
        .alarms.filter((a) => !filter.state || a.state === filter.state)
        .filter((a) => !filter.severities?.length || filter.severities.includes(a.severity))
        .filter((a) => !filter.lineIds?.length || filter.lineIds.includes(a.lineId))
        .filter((a) => !filter.assetId || a.assetId === filter.assetId)
        .filter((a) => !q || a.message.toLowerCase().includes(q) || a.assetId.toLowerCase().includes(q) || a.id.toLowerCase().includes(q)),
    );
  },

  /** Acknowledges the given alarms that are still active; returns how many changed. */
  acknowledgeAlarms: (ids: string[]): Promise<number> => {
    const now = iso(Date.now());
    const wanted = new Set(ids);
    let count = 0;
    mutate((s) => ({
      ...s,
      alarms: s.alarms.map((a) => {
        if (!wanted.has(a.id) || a.state !== 'active') return a;
        count++;
        return { ...a, state: 'acknowledged' as const, acknowledgedBy: currentUser.name, acknowledgedAt: now };
      }),
    }));
    return respond(() => count);
  },

  getWorkOrders: (filter: { status?: WorkOrderStatus; assetId?: string } = {}): Promise<WorkOrder[]> =>
    respond(() =>
      db
        .get()
        .workOrders.filter((w) => !filter.status || w.status === filter.status)
        .filter((w) => !filter.assetId || w.assetId === filter.assetId),
    ),

  /** Creates an open work order. Rejects an asset or assignee that doesn't exist. */
  createWorkOrder: (input: NewWorkOrder): Promise<WorkOrder> => {
    if (!db.get().assets.some((a) => a.id === input.assetId)) return Promise.reject(new Error(`Unknown asset ${input.assetId}`));
    if (!people.some((p) => p.id === input.assigneeId)) return Promise.reject(new Error(`Unknown person ${input.assigneeId}`));
    const existing = db.get().workOrders;
    const nextNumber = Math.max(1041, ...existing.map((w) => Number(w.id.slice(3)))) + 1;
    const order: WorkOrder = { ...input, id: `WO-${nextNumber}`, status: 'open', createdAt: iso(Date.now()) };
    mutate((s) => ({ ...s, workOrders: [order, ...s.workOrders] }));
    return respond(() => order);
  },

  updateWorkOrderStatus: (id: string, status: WorkOrderStatus): Promise<WorkOrder | null> => {
    mutate((s) => ({ ...s, workOrders: s.workOrders.map((w) => (w.id === id ? { ...w, status } : w)) }));
    return respond(() => db.get().workOrders.find((w) => w.id === id) ?? null);
  },

  deleteWorkOrder: (id: string): Promise<void> => {
    mutate((s) => ({ ...s, workOrders: s.workOrders.filter((w) => w.id !== id) }));
    return respond(() => undefined);
  },

  /**
   * Starts the live alarm feed and returns a function that stops it. Mock: raises a simulated
   * alarm every 90 s. A real backend would open a WebSocket or server-sent events stream here and
   * call notifyChange() for each message.
   */
  startLiveFeed: (): (() => void) => startAlarmFeed(90_000, notifyChange),
};

/** Today as yyyy-mm-dd in local time (for date inputs and due dates). */
export const today = () => isoDate(Date.now());
