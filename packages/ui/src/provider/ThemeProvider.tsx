import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useMediaQuery } from '../utils/hooks';

export type ThemePreference = 'dark' | 'light' | 'system';
export type ResolvedTheme = 'dark' | 'light';
export type Density = 'default' | 'compact';

export interface ThemeContextValue {
  /** What the user chose. */
  theme: ThemePreference;
  /** What is on screen ('system' resolved through prefers-color-scheme). */
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: ThemePreference) => void;
  density: Density;
  setDensity: (density: Density) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

interface Stored {
  theme?: ThemePreference;
  density?: Density;
}

function readStored(key: string | false): Stored {
  if (!key) return {};
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? '{}') as Stored;
  } catch {
    return {};
  }
}

export interface ThemeProviderProps {
  children: ReactNode;
  /** Dark shows first in this design system. */
  defaultTheme?: ThemePreference;
  defaultDensity?: Density;
  /** localStorage key that remembers the choice; `false` to not remember. */
  storageKey?: string | false;
}

/**
 * Sets `data-theme` and `data-density` on <html> so every token in tokens.css follows.
 * Use `useTheme()` to read or change them.
 */
export function ThemeProvider({
  children,
  defaultTheme = 'dark',
  defaultDensity = 'default',
  storageKey = 'ixa-ui-theme',
}: ThemeProviderProps) {
  const [theme, setThemeState] = useState<ThemePreference>(() => readStored(storageKey).theme ?? defaultTheme);
  const [density, setDensityState] = useState<Density>(() => readStored(storageKey).density ?? defaultDensity);
  const prefersLight = useMediaQuery('(prefers-color-scheme: light)');
  const resolvedTheme: ResolvedTheme = theme === 'system' ? (prefersLight ? 'light' : 'dark') : theme;

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = resolvedTheme;
    if (density === 'compact') root.dataset.density = 'compact';
    else delete root.dataset.density;
  }, [resolvedTheme, density]);

  useEffect(() => {
    if (!storageKey) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({ theme, density }));
    } catch {
      // Storage can be blocked (private mode); the choice then lasts for this visit only.
    }
  }, [storageKey, theme, density]);

  const setTheme = useCallback((next: ThemePreference) => setThemeState(next), []);
  const setDensity = useCallback((next: Density) => setDensityState(next), []);

  const value = useMemo(
    () => ({ theme, resolvedTheme, setTheme, density, setDensity }),
    [theme, resolvedTheme, setTheme, density, setDensity],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside <ThemeProvider> (or <UIProvider>).');
  return context;
}
