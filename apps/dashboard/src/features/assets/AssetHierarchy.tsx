import { useEffect, useMemo, useState } from 'react';
import { Icon, Tree } from '@ixa/ui';
import type { IconName, TreeNode } from '@ixa/ui';
import type { Asset, AssetType } from '../../data/types';
import { useReferenceData } from '../../hooks/useReferenceData';
import { assetStatusMeta } from '../../lib/domain';
import type { HierarchySelection } from './useAssetsView';
import styles from './Assets.module.css';

const typeIcon: Record<AssetType, IconName> = {
  Press: 'machine-a',
  Robot: 'robotic-arm',
  Conveyor: 'truck',
  'CNC mill': 'machine-a',
  Oven: 'thermometer',
  Compressor: 'gauge',
  Pump: 'water-plant',
  Packer: 'box-open',
};

type NodeData = { selection: HierarchySelection; asset?: Pick<Asset, 'status'> };

interface AssetHierarchyProps {
  /** Live assets, for the status marks; the tree is built from the reference data. */
  assets: Asset[] | undefined;
  /** 'site', 'line:<id>' or 'asset:<id>'; null when several lines are in scope. */
  selectedId: string | null;
  onSelect: (selection: HierarchySelection) => void;
}

/**
 * The plant as a tree (iX ix-tree): plant, then its lines, then their assets. Choosing a node
 * scopes the table; an asset that needs attention carries a status mark with its status in words.
 */
export function AssetHierarchy({ assets, selectedId, onSelect }: AssetHierarchyProps) {
  const { site, lines, assets: assetList } = useReferenceData();
  const statusById = useMemo(() => new Map((assets ?? []).map((a) => [a.id, a.status])), [assets]);

  const items = useMemo<TreeNode<NodeData>[]>(
    () => [
      {
        id: 'site',
        label: site.name,
        icon: 'plant',
        data: { selection: { kind: 'site' } },
        children: lines.map((line) => ({
          id: `line:${line.id}`,
          label: `${line.name} · ${line.process}`,
          icon: 'capacity',
          data: { selection: { kind: 'line', lineId: line.id } },
          children: assetList
            .filter((a) => a.lineId === line.id)
            .map((a) => ({
              id: `asset:${a.id}`,
              label: a.name,
              icon: typeIcon[a.type],
              data: { selection: { kind: 'asset', assetId: a.id, lineId: a.lineId } },
            })),
        })),
      },
    ],
    [site.name, lines, assetList],
  );

  // The plant starts open; the branch of whatever gets selected opens so it stays in view.
  const [expandedIds, setExpandedIds] = useState<string[]>(['site']);
  useEffect(() => {
    if (!selectedId?.startsWith('asset:')) return;
    const lineId = assetList.find((a) => `asset:${a.id}` === selectedId)?.lineId;
    if (!lineId) return;
    setExpandedIds((open) => {
      const wanted = ['site', `line:${lineId}`].filter((id) => !open.includes(id));
      return wanted.length ? [...open, ...wanted] : open;
    });
  }, [selectedId, assetList]);

  return (
    <Tree<NodeData>
      aria-label={`${site.name} hierarchy`}
      className={styles.tree}
      items={items}
      expandedIds={expandedIds}
      onExpandedChange={setExpandedIds}
      selectedId={selectedId}
      onSelectedChange={(id) => {
        const selection = id ? findSelection(items, id) : undefined;
        if (selection) onSelect(selection);
      }}
      renderItem={(node) => {
        const status = node.id.startsWith('asset:') ? statusById.get(node.id.slice(6)) : undefined;
        const flagged = status && status !== 'running';
        return (
          <span className={styles.treeRow}>
            {node.icon && <Icon name={node.icon} size="sm" className={styles.treeIcon} />}
            <span className={styles.treeLabel} title={node.label}>
              {node.label}
            </span>
            {flagged && (
              <Icon
                name={assetStatusMeta[status].icon}
                size="sm"
                tone={assetStatusMeta[status].status === 'neutral' ? 'secondary' : assetStatusMeta[status].status}
                label={assetStatusMeta[status].label}
                className={styles.treeStatus}
              />
            )}
          </span>
        );
      }}
    />
  );
}

function findSelection(nodes: TreeNode<NodeData>[], id: string): HierarchySelection | undefined {
  for (const node of nodes) {
    if (node.id === id) return node.data?.selection;
    const found = node.children && findSelection(node.children, id);
    if (found) return found;
  }
  return undefined;
}
