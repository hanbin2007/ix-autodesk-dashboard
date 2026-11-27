import { useCallback, useState } from 'react';

function read(key: string): boolean | undefined {
  try {
    const value = window.localStorage.getItem(key);
    return value === 'true' ? true : value === 'false' ? false : undefined;
  } catch {
    return undefined;
  }
}

/**
 * A yes/no preference kept in localStorage, such as whether a pane is open. Until the person
 * changes it, it is `fallback`. When `key` changes (another layout), the stored value for the new
 * key is read. Storage that is blocked or full is ignored.
 */
export function useStoredFlag(key: string, fallback: boolean): [boolean, (value: boolean) => void] {
  const [state, setState] = useState(() => ({ key, value: read(key) ?? fallback }));
  let current = state;
  if (state.key !== key) {
    current = { key, value: read(key) ?? fallback };
    setState(current);
  }
  const set = useCallback(
    (next: boolean) => {
      setState({ key, value: next });
      try {
        window.localStorage.setItem(key, String(next));
      } catch {
        // Not remembered; the state still changes.
      }
    },
    [key],
  );
  return [current.value, set];
}
