import { useCallback } from 'react';
import { useSearchParams } from 'react-router';
import type { AssetStatus } from '../../data/types';
import { useReferenceData } from '../../hooks/useReferenceData';
import { assetStatusOrder } from '../../lib/domain';

const list = (value: string | null) => (value ?? '').split(',').filter(Boolean);

/** What the hierarchy has selected: the whole plant, one line or one asset. */
export type HierarchySelection = { kind: 'site' } | { kind: 'line'; lineId: string } | { kind: 'asset'; assetId: string; lineId: string };

/**
 * The Assets page state, kept in the URL so every view can be linked and survives a reload:
 * ?q= search, ?lines= line ids, ?status= statuses, ?asset= the asset whose details are open.
 */
export function useAssetsView() {
  const [params, setParams] = useSearchParams();
  const { validLineIds } = useReferenceData();

  const query = params.get('q') ?? '';
  const lineIds = validLineIds(list(params.get('lines')));
  const statuses = list(params.get('status')).filter((s): s is AssetStatus => assetStatusOrder.includes(s as AssetStatus));
  const assetId = params.get('asset');
  const filtered = Boolean(query || lineIds.length || statuses.length);

  /** Sets or removes parameters. Opening or closing an asset adds a history entry; filters don't. */
  const update = useCallback(
    (changes: Partial<Record<'q' | 'lines' | 'status' | 'asset', string | null>>) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          return next;
        },
        { replace: !('asset' in changes) },
      ),
    [setParams],
  );

  /** The hierarchy shows the asset when one is open, else the single line in scope, else the plant. */
  const hierarchyId = assetId ? `asset:${assetId}` : lineIds.length === 1 ? `line:${lineIds[0]}` : lineIds.length === 0 ? 'site' : null;

  /**
   * A hierarchy node was chosen. The plant or a line sets the scope and closes the asset; an asset
   * opens and narrows the table to its line, dropping the search and status filters, so its row is
   * always in view.
   */
  const selectInHierarchy = useCallback(
    (selection: HierarchySelection) => {
      if (selection.kind === 'site') update({ lines: null, asset: null });
      else if (selection.kind === 'line') update({ lines: selection.lineId, asset: null });
      else update({ lines: selection.lineId, q: null, status: null, asset: selection.assetId });
    },
    [update],
  );

  return {
    query,
    lineIds,
    statuses,
    assetId,
    filtered,
    hierarchyId,
    setQuery: (value: string) => update({ q: value || null }),
    setLineIds: (ids: string[]) => update({ lines: ids.length ? ids.join(',') : null }),
    setStatuses: (values: AssetStatus[]) => update({ status: values.length ? values.join(',') : null }),
    openAsset: (id: string | null) => update({ asset: id }),
    selectInHierarchy,
    /** Clears search, lines and statuses; the open asset stays open. */
    clearFilters: () => update({ q: null, lines: null, status: null }),
  };
}
