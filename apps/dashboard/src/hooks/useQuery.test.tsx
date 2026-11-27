import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { notifyChange } from '../services/changes';
import { useQuery } from './useQuery';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

describe('useQuery', () => {
  it('marks the previous key’s result while the new key loads', async () => {
    const pending = new Map<string, ReturnType<typeof deferred<string>>>();
    const fetchFor = (key: string) => {
      const d = deferred<string>();
      pending.set(key, d);
      return d.promise;
    };
    const { result, rerender } = renderHook(({ k }) => useQuery([k], () => fetchFor(k)), { initialProps: { k: '24h' } });
    // The fetcher starts a microtask after the effect.
    await waitFor(() => expect(pending.has('24h')).toBe(true));
    await act(async () => pending.get('24h')!.resolve('hourly'));
    expect(result.current.data).toBe('hourly');
    expect(result.current.isPreviousData).toBe(false);

    rerender({ k: '7d' });
    expect(result.current.data).toBe('hourly');
    expect(result.current.isPreviousData).toBe(true);
    await waitFor(() => expect(pending.has('7d')).toBe(true));
    await act(async () => pending.get('7d')!.resolve('daily'));
    expect(result.current.data).toBe('daily');
    expect(result.current.isPreviousData).toBe(false);
  });

  it('ignores a response that arrives after the query was disabled', async () => {
    const d = deferred<string>();
    const { result, rerender } = renderHook(({ on }) => useQuery(['x'], () => d.promise, { enabled: on }), {
      initialProps: { on: true },
    });
    rerender({ on: false });
    expect(result.current.isFetching).toBe(false);
    await act(async () => d.resolve('late'));
    expect(result.current.data).toBeUndefined();
  });

  it('turns a fetcher that throws into an error instead of crashing', async () => {
    const { result } = renderHook(() =>
      useQuery(['boom'], () => {
        throw new Error('bad input');
      }),
    );
    await waitFor(() => expect(result.current.error?.message).toBe('bad input'));
  });

  it('refetches when the data changes', async () => {
    let calls = 0;
    renderHook(() => useQuery(['n'], async () => ++calls));
    await waitFor(() => expect(calls).toBe(1));
    act(() => notifyChange());
    await waitFor(() => expect(calls).toBe(2));
  });
});
