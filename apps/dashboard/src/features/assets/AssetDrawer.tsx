import { Drawer } from '@ixa/ui';
import { useReferenceData } from '../../hooks/useReferenceData';
import { AssetDetails } from './AssetDetails';

interface AssetDrawerProps {
  assetId: string | null;
  onClose: () => void;
  onPlanMaintenance: (assetId: string) => void;
}

/**
 * Asset details on phones, where the panes don't fit: the same content as the Details pane, in a
 * drawer that covers the screen.
 */
export function AssetDrawer({ assetId, onClose, onPlanMaintenance }: AssetDrawerProps) {
  const { assetName, lineLabel, assets } = useReferenceData();
  const known = assets.find((a) => a.id === assetId);

  return (
    <Drawer
      open={Boolean(assetId)}
      onClose={onClose}
      width={520}
      title={assetId ? assetName(assetId) : ''}
      subtitle={known ? `${known.id} · ${known.type} · ${lineLabel(known.lineId)}` : undefined}
    >
      {assetId && <AssetDetails assetId={assetId} onPlanMaintenance={onPlanMaintenance} headingLevel={3} hideTitle />}
    </Drawer>
  );
}
