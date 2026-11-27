import { createContext, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';
import { Button, EmptyState } from '@ixa/ui';
import { PageLoading } from '../app/PageLoading';
import type { ReferenceData } from '../data/types';
import { api } from '../services/api';
import { useQuery } from './useQuery';

export interface Reference extends ReferenceData {
  lineName: (id: string) => string;
  /** "Line 3 · Assembly" */
  lineLabel: (id: string) => string;
  assetName: (id: string) => string;
  personName: (id: string) => string;
  /** Options for line pickers. */
  lineOptions: Array<{ value: string; label: string }>;
  /** Known line ids only, without duplicates (for ids that come from the URL). */
  validLineIds: (ids: readonly string[]) => string[];
}

const ReferenceContext = createContext<Reference | null>(null);

/** Loads the lookups (site, lines, people, assets, user) once; pages read them synchronously. */
export function ReferenceDataProvider({ children }: { children: ReactNode }) {
  const { data, error, refetch } = useQuery(['reference'], () => api.getReferenceData());
  const value = useMemo<Reference | null>(() => {
    if (!data) return null;
    const lines = new Map(data.lines.map((l) => [l.id, l]));
    const assets = new Map(data.assets.map((a) => [a.id, a]));
    const people = new Map(data.people.map((p) => [p.id, p]));
    return {
      ...data,
      lineName: (id) => lines.get(id)?.name ?? id,
      lineLabel: (id) => {
        const line = lines.get(id);
        return line ? `${line.name} · ${line.process}` : id;
      },
      assetName: (id) => assets.get(id)?.name ?? id,
      personName: (id) => people.get(id)?.name ?? '—',
      lineOptions: data.lines.map((l) => ({ value: l.id, label: `${l.name} · ${l.process}` })),
      validLineIds: (ids) => [...new Set(ids)].filter((id) => lines.has(id)),
    };
  }, [data]);

  if (!value) {
    return error ? (
      <EmptyState
        icon="error"
        title="Could not load the plant"
        description="The server did not answer. Check the connection and try again."
        action={<Button onClick={refetch}>Try again</Button>}
      />
    ) : (
      <PageLoading />
    );
  }
  return <ReferenceContext.Provider value={value}>{children}</ReferenceContext.Provider>;
}

export function useReferenceData(): Reference {
  const context = useContext(ReferenceContext);
  if (!context) throw new Error('useReferenceData must be used inside <ReferenceDataProvider>.');
  return context;
}
