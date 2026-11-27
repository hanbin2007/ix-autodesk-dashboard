/**
 * An in-memory store standing in for the backend. It holds the mutable records (alarm state,
 * work orders) and notifies subscribers on every change, so every screen that reads them
 * refreshes. Replace src/services/api.ts to talk to a real backend; nothing else reads this file.
 */
import { alarms as alarmFixtures, assets as assetFixtures, workOrders as workOrderFixtures } from './fixtures';
import type { Alarm, Asset, WorkOrder } from './types';

interface State {
  alarms: Alarm[];
  assets: Asset[];
  workOrders: WorkOrder[];
}

let state: State = {
  alarms: structuredClone(alarmFixtures),
  assets: structuredClone(assetFixtures),
  workOrders: structuredClone(workOrderFixtures),
};

let version = 0;
const listeners = new Set<() => void>();

export const db = {
  get: (): Readonly<State> => state,
  /** Increases on every change. */
  version: () => version,
  update(change: (draft: State) => State): void {
    state = change(state);
    version++;
    listeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  /** Back to the seeded data (tests). */
  reset(): void {
    state = {
      alarms: structuredClone(alarmFixtures),
      assets: structuredClone(assetFixtures),
      workOrders: structuredClone(workOrderFixtures),
    };
    version++;
    listeners.forEach((listener) => listener());
  },
};
