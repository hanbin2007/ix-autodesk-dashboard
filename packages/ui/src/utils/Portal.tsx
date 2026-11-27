import { createContext, useContext, useId } from 'react';
import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';

/** The chain of overlay layers this part of the tree is rendered inside, outermost first. */
const LayerContext = createContext<readonly string[]>([]);

export const LAYER_ATTRIBUTE = 'data-ixa-layer';
export const LAYER_CHAIN_ATTRIBUTE = 'data-ixa-layer-chain';

/**
 * Renders children at the end of document.body. Floating layers (menus, tooltips, toasts,
 * modals) use it so no parent's overflow or stacking clips them. Theme and density tokens
 * still apply because they are set on <html>.
 *
 * Each portal is a layer that remembers which layers it was opened from (a menu opened inside a
 * popover inside a modal). Outside-click dismissal and focus traps use that chain, so a child
 * overlay counts as "inside" its parents, and an unrelated overlay does not.
 */
export function Portal({ children }: { children: ReactNode }) {
  const parentChain = useContext(LayerContext);
  const id = useId();
  if (typeof document === 'undefined') return null;
  const chain = [...parentChain, id];
  return createPortal(
    <LayerContext.Provider value={chain}>
      <div {...{ [LAYER_ATTRIBUTE]: id, [LAYER_CHAIN_ATTRIBUTE]: chain.join(' ') }} style={{ display: 'contents' }}>
        {children}
      </div>
    </LayerContext.Provider>,
    document.body,
  );
}

/** The layer id that holds `node`, or null when it is in the page itself. */
export function layerIdOf(node: Node | null): string | null {
  const element = node instanceof Element ? node : (node?.parentElement ?? null);
  return element?.closest(`[${LAYER_ATTRIBUTE}]`)?.getAttribute(LAYER_ATTRIBUTE) ?? null;
}

/** Whether `node` sits in `layerId` or in a layer opened from inside it. */
export function isInLayerOrDescendant(node: Node | null, layerId: string): boolean {
  const element = node instanceof Element ? node : (node?.parentElement ?? null);
  const chain = element?.closest(`[${LAYER_CHAIN_ATTRIBUTE}]`)?.getAttribute(LAYER_CHAIN_ATTRIBUTE);
  return chain ? chain.split(' ').includes(layerId) : false;
}
