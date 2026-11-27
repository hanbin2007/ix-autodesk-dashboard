import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { changes } from '../services/changes';

export interface QueryResult<T> {
  /** The latest result. While a new key loads, this is still the previous key's result (see isPreviousData). */
  data: T | undefined;
  error: Error | undefined;
  /** First load: no data yet. */
  isLoading: boolean;
  /** Any request in flight, including refetches (the old data stays on screen, dimmed). */
  isFetching: boolean;
  /**
   * True while `data` belongs to an earlier key (the filters changed and the new result hasn't
   * arrived). Show it dimmed, but don't export or act on it.
   */
  isPreviousData: boolean;
  /** When the data last arrived. */
  updatedAt: number | undefined;
  refetch: () => void;
}

export interface QueryOptions {
  /** Refetch on this interval, ms. */
  refreshMs?: number;
  /** Skip fetching (e.g. nothing selected). A disabled query ignores any request still in flight. */
  enabled?: boolean;
}

interface State<T> {
  key?: string;
  data?: T;
  error?: Error;
  updatedAt?: number;
  fetching: boolean;
}

/**
 * Loads data with a fetcher; refetches when `key` changes, when the data changes (services/changes)
 * or on an interval; keeps the previous result on screen while refetching; ignores out-of-date
 * responses, including ones that arrive after the query was disabled or unmounted.
 */
export function useQuery<T>(key: unknown[], fetcher: () => Promise<T>, options: QueryOptions = {}): QueryResult<T> {
  const { refreshMs, enabled = true } = options;
  const keyString = JSON.stringify(key);
  const changeVersion = useSyncExternalStore(changes.subscribe, changes.version, changes.version);
  const [state, setState] = useState<State<T>>({ fetching: enabled });
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const requestId = useRef(0);
  const [tick, setTick] = useState(0);

  const refetch = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (!enabled) {
      requestId.current++;
      setState((s) => (s.fetching ? { ...s, fetching: false } : s));
      return;
    }
    const id = ++requestId.current;
    setState((s) => (s.fetching ? s : { ...s, fetching: true }));
    // Calling the fetcher inside a promise turns synchronous throws into rejections.
    Promise.resolve()
      .then(() => fetcherRef.current())
      .then((data) => {
        if (id === requestId.current) setState({ key: keyString, data, error: undefined, updatedAt: Date.now(), fetching: false });
      })
      .catch((error: unknown) => {
        if (id === requestId.current)
          setState((s) => ({ ...s, error: error instanceof Error ? error : new Error(String(error)), fetching: false }));
      });
    return () => {
      // A newer request or unmount makes this one stale.
      if (id === requestId.current) requestId.current++;
    };
  }, [keyString, changeVersion, tick, enabled]);

  useEffect(() => {
    if (!refreshMs || !enabled) return;
    const timer = window.setInterval(refetch, refreshMs);
    return () => window.clearInterval(timer);
  }, [refreshMs, enabled, refetch]);

  return {
    data: state.data,
    error: state.error,
    isLoading: state.data === undefined && state.fetching,
    isFetching: enabled && state.fetching,
    isPreviousData: state.data !== undefined && state.key !== keyString,
    updatedAt: state.updatedAt,
    refetch,
  };
}
