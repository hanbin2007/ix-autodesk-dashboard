/**
 * Change notifications for the data the screens show. The API calls `notifyChange()` after every
 * write (and when the live feed delivers something new); `useQuery` refetches on each change.
 * With a real backend, call `notifyChange()` from the WebSocket/SSE handler too.
 */

let version = 0;
const listeners = new Set<() => void>();

export const changes = {
  /** Increases on every change. */
  version: () => version,
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export function notifyChange(): void {
  version++;
  listeners.forEach((listener) => listener());
}
