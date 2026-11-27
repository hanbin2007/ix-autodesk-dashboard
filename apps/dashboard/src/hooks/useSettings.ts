import { useSyncExternalStore } from 'react';

/** App preferences that aren't theme or density (those live in the framework's ThemeProvider). */
export interface Settings {
  temperatureUnit: 'C' | 'F';
  liveUpdates: boolean;
  /** Seconds between automatic refreshes. */
  refreshSeconds: number;
  notifyCritical: boolean;
  notifyWarnings: boolean;
  notifyMaintenance: boolean;
}

export const defaultSettings: Settings = {
  temperatureUnit: 'C',
  liveUpdates: true,
  refreshSeconds: 30,
  notifyCritical: true,
  notifyWarnings: true,
  notifyMaintenance: false,
};

const KEY = 'plant-ops-settings';
const listeners = new Set<() => void>();

function load(): Settings {
  try {
    return { ...defaultSettings, ...(JSON.parse(window.localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) };
  } catch {
    return defaultSettings;
  }
}

let current: Settings = load();

export const settingsStore = {
  get: () => current,
  set(patch: Partial<Settings>) {
    current = { ...current, ...patch };
    try {
      window.localStorage.setItem(KEY, JSON.stringify(current));
    } catch {
      // Remembered for this visit only when storage is blocked.
    }
    listeners.forEach((l) => l());
  },
  reset() {
    settingsStore.set(defaultSettings);
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

/** The current settings and a setter that applies a change immediately. */
export function useSettings(): [Settings, (patch: Partial<Settings>) => void] {
  const settings = useSyncExternalStore(settingsStore.subscribe, settingsStore.get, settingsStore.get);
  return [settings, settingsStore.set];
}
