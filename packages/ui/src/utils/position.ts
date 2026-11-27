import { useCallback, useRef, useState } from 'react';
import type { CSSProperties, RefObject } from 'react';
import { useIsoLayoutEffect } from './hooks';

export type Placement =
  | 'top'
  | 'top-start'
  | 'top-end'
  | 'bottom'
  | 'bottom-start'
  | 'bottom-end'
  | 'left'
  | 'right';

/** Default distance between anchor and floating element. */
const DEFAULT_OFFSET = 4;
/** Space kept free at the viewport edges. */
const MARGIN = 8;
/** Closest an arrow's center may get to the floating element's corner. */
const ARROW_PADDING = 12;

interface Box {
  width: number;
  height: number;
}

type Side = 'top' | 'bottom' | 'left' | 'right';

function sideOf(placement: Placement): Side {
  return placement.split('-')[0] as Side;
}

function place(anchor: Edges & Box, floating: Box, placement: Placement, offset: number): { top: number; left: number } {
  const [side, align] = placement.split('-') as [Side, 'start' | 'end' | undefined];
  let top = 0;
  let left = 0;
  if (side === 'top' || side === 'bottom') {
    top = side === 'top' ? anchor.top - floating.height - offset : anchor.bottom + offset;
    if (align === 'start') left = anchor.left;
    else if (align === 'end') left = anchor.right - floating.width;
    else left = anchor.left + anchor.width / 2 - floating.width / 2;
  } else {
    left = side === 'left' ? anchor.left - floating.width - offset : anchor.right + offset;
    top = anchor.top + anchor.height / 2 - floating.height / 2;
  }
  return { top, left };
}

const FLIP: Record<Placement, Placement> = {
  top: 'bottom',
  'top-start': 'bottom-start',
  'top-end': 'bottom-end',
  bottom: 'top',
  'bottom-start': 'top-start',
  'bottom-end': 'top-end',
  left: 'right',
  right: 'left',
};

function viewport(): { width: number; height: number } {
  if (typeof document === 'undefined') return { width: Infinity, height: Infinity };
  const root = document.documentElement;
  // clientWidth leaves out a vertical scrollbar; jsdom reports 0, so fall back to the window.
  return { width: root.clientWidth || window.innerWidth, height: root.clientHeight || window.innerHeight };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

/** The edges of a box in viewport coordinates. */
export interface Edges {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

const AVAILABLE_HEIGHT = '--ixa-floating-available-height';

/**
 * The height the floating element would take without the available-height cap this hook sets.
 * Below the cap it already shows that height; at the cap the cap is lifted for one measurement,
 * so a picker squeezed into a sliver on one side can still be compared with the other side.
 */
function naturalHeight(floating: HTMLElement, height: number, view: Box): number {
  const cap = parseFloat(floating.style.getPropertyValue(AVAILABLE_HEIGHT));
  if (!(cap >= 0) || height < cap - 1) return height;
  const previous = floating.style.getPropertyValue(AVAILABLE_HEIGHT);
  floating.style.setProperty(AVAILABLE_HEIGHT, `${Math.max(0, view.height - 2 * MARGIN)}px`);
  const natural = floating.offsetHeight;
  floating.style.setProperty(AVAILABLE_HEIGHT, previous);
  return Math.max(height, natural);
}

/**
 * The ancestors that clip `anchor` (overflow other than visible), nearest first, as floating-ui
 * finds them for iX's `hide` middleware. A fixed element escapes the ones above it. Read once
 * per opening: the overflow styles don't change on scroll, only the boxes move.
 */
function clippingAncestors(anchor: Element): Element[] {
  const result: Element[] = [];
  if (typeof window === 'undefined') return result;
  if (window.getComputedStyle(anchor).position === 'fixed') return result;
  for (let node = anchor.parentElement; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
    const style = window.getComputedStyle(node);
    if (style.display !== 'inline' && style.display !== 'contents' && /auto|scroll|overlay|hidden|clip/.test(`${style.overflow}${style.overflowX}${style.overflowY}`)) {
      result.push(node);
    }
    if (style.position === 'fixed') break;
  }
  return result;
}

/** The part of the viewport that `ancestors` leave visible (their padding boxes, without scrollbars). */
function clipEdges(ancestors: Element[], view: Box): Edges {
  const clip: Edges = { top: 0, right: view.width, bottom: view.height, left: 0 };
  for (const element of ancestors) {
    const r = element.getBoundingClientRect();
    const left = r.left + element.clientLeft;
    const top = r.top + element.clientTop;
    clip.left = Math.max(clip.left, left);
    clip.top = Math.max(clip.top, top);
    clip.right = Math.min(clip.right, left + element.clientWidth);
    clip.bottom = Math.min(clip.bottom, top + element.clientHeight);
  }
  return clip;
}

/** @internal Whether the anchor lies wholly outside the visible area (iX hides the floating element then). */
export function isAnchorHidden(anchor: Edges, clip: Edges): boolean {
  return anchor.bottom < clip.top || anchor.top > clip.bottom || anchor.right < clip.left || anchor.left > clip.right;
}

/** @internal The measured sizes `layoutFloating` works from. */
export interface FloatingBox {
  width: number;
  /** The current height. */
  height: number;
  /** The height without the available-height cap (at least `height`). */
  naturalHeight: number;
}

/** @internal Where the floating element goes; `anchorHidden` is worked out separately. */
export type FloatingLayout = Omit<FloatingState, 'anchorHidden'>;

/**
 * @internal Exported for tests. Picks the side and the position of a floating element next to
 * `anchor` within a viewport of `view`: the preferred side when the element fits there, else the
 * other side when it fits there or has more room, so a picker taller than both sides opens where
 * the most of it shows (and is capped to that room by `availableHeight`).
 */
export function layoutFloating(
  anchor: Edges & Box,
  floating: FloatingBox,
  view: Box,
  placement: Placement,
  offset: number,
): FloatingLayout {
  const availableWidth = Math.max(0, view.width - 2 * MARGIN);
  const width = Math.min(floating.width, availableWidth);
  const room = (side: Side) =>
    side === 'top'
      ? anchor.top - offset - MARGIN
      : side === 'bottom'
        ? view.height - anchor.bottom - offset - MARGIN
        : side === 'left'
          ? anchor.left - offset - MARGIN
          : view.width - anchor.right - offset - MARGIN;
  const need = (side: Side) => (side === 'top' || side === 'bottom' ? floating.naturalHeight : width);

  let chosen = placement;
  const preferred = sideOf(placement);
  const other = sideOf(FLIP[placement]);
  if (need(preferred) > room(preferred) && (need(other) <= room(other) || room(other) > room(preferred))) {
    chosen = FLIP[placement];
  }
  const side = sideOf(chosen);
  const vertical = side === 'top' || side === 'bottom';
  const availableHeight = Math.max(0, vertical ? room(side) : view.height - 2 * MARGIN);
  // Held below its natural height by the cap, the element takes the new cap's height; otherwise
  // (it fits, or it doesn't use the cap) it keeps the height it has.
  const height = floating.naturalHeight > floating.height ? Math.min(floating.naturalHeight, availableHeight) : floating.height;
  const box = { width, height };
  const pos = place(anchor, box, chosen, offset);
  const left = clamp(pos.left, MARGIN, view.width - box.width - MARGIN);
  const top = clamp(pos.top, MARGIN, view.height - box.height - MARGIN);
  const size = vertical ? box.width : box.height;
  const center = vertical ? anchor.left + anchor.width / 2 - left : anchor.top + anchor.height / 2 - top;
  const arrowOffset = size < 2 * ARROW_PADDING ? size / 2 : clamp(center, ARROW_PADDING, size - ARROW_PADDING);
  return {
    top: Math.round(top),
    left: Math.round(left),
    placement: chosen,
    positioned: true,
    availableWidth,
    availableHeight: Math.round(availableHeight),
    anchorWidth: Math.round(anchor.width),
    arrowOffset: Math.round(arrowOffset),
  };
}

export interface FloatingOptions {
  /** At least as wide as the anchor (select lists). Capped to the viewport. */
  matchWidth?: boolean;
  /** Minimum width in px. Capped to the viewport, so it never causes horizontal overflow. */
  minWidth?: number;
  /** Distance from the anchor in px (default 4). */
  offset?: number;
}

export interface FloatingPosition {
  /**
   * Fixed-position style for the floating element. It also sets
   * `--ixa-floating-available-width` / `--ixa-floating-available-height` (the viewport space the
   * element may use), for CSS like `max-width: min(360px, var(--ixa-floating-available-width))`.
   */
  style: CSSProperties;
  /** The placement used after flipping. */
  placement: Placement;
  /** False until the element has been measured and placed; it stays hidden until then. */
  positioned: boolean;
  /** Where the anchor's center falls along the floating element's edge, in px (for arrows). */
  arrowOffset: number;
  /** The anchor is scrolled out of the viewport or out of an ancestor that clips it (a scrolling pane). */
  anchorHidden: boolean;
}

interface FloatingState {
  top: number;
  left: number;
  placement: Placement;
  positioned: boolean;
  availableWidth: number;
  availableHeight: number;
  anchorWidth: number;
  arrowOffset: number;
  anchorHidden: boolean;
}

function initialState(placement: Placement): FloatingState {
  const view = viewport();
  return {
    top: 0,
    left: 0,
    placement,
    positioned: false,
    availableWidth: Math.max(0, view.width - 2 * MARGIN),
    availableHeight: Math.max(0, view.height - 2 * MARGIN),
    anchorWidth: 0,
    arrowOffset: 0,
    anchorHidden: false,
  };
}

function sameState(a: FloatingState, b: FloatingState): boolean {
  return (
    a.top === b.top &&
    a.left === b.left &&
    a.placement === b.placement &&
    a.positioned === b.positioned &&
    a.availableWidth === b.availableWidth &&
    a.availableHeight === b.availableHeight &&
    a.anchorWidth === b.anchorWidth &&
    a.arrowOffset === b.arrowOffset &&
    a.anchorHidden === b.anchorHidden
  );
}

/**
 * Positions a floating element (fixed) next to an anchor: flips to the other side when it
 * doesn't fit (or, when it fits on neither, to the side with more room), then keeps it inside
 * the viewport. Widths are capped to the viewport. While open it follows scrolling, window
 * resizes, size changes of both elements, and anchor moves.
 */
export function useFloatingPosition(
  open: boolean,
  anchorRef: RefObject<HTMLElement | null>,
  floatingRef: RefObject<HTMLElement | null>,
  placement: Placement = 'bottom-start',
  options: FloatingOptions = {},
): FloatingPosition {
  const { matchWidth = false, minWidth, offset = DEFAULT_OFFSET } = options;
  const [state, setState] = useState<FloatingState>(() => initialState(placement));

  // The anchor's clipping ancestors, found once per anchor while open.
  const clipping = useRef<{ anchor: Element; ancestors: Element[] } | null>(null);

  const compute = useCallback((): FloatingState | null => {
    const anchor = anchorRef.current;
    const floating = floatingRef.current;
    if (!anchor || !floating) return null;
    const a = anchor.getBoundingClientRect();
    const view = viewport();
    const width = matchWidth ? Math.max(a.width, floating.offsetWidth) : floating.offsetWidth;
    const height = floating.offsetHeight;
    const layout = layoutFloating(a, { width, height, naturalHeight: naturalHeight(floating, height, view) }, view, placement, offset);
    if (clipping.current?.anchor !== anchor) clipping.current = { anchor, ancestors: clippingAncestors(anchor) };
    // iX (floating-ui `hide`): hidden once the anchor is scrolled out of the viewport or out of
    // a scrolling ancestor, such as a pane whose content scrolls.
    return { ...layout, anchorHidden: isAnchorHidden(a, clipEdges(clipping.current.ancestors, view)) };
  }, [anchorRef, floatingRef, placement, matchWidth, offset]);

  // A layout effect measures right after the element mounts, so it never paints in the wrong spot.
  useIsoLayoutEffect(() => {
    if (!open) {
      setState((prev) => (prev.positioned ? initialState(placement) : prev));
      return;
    }
    // Overflow styles may have changed since the last opening.
    clipping.current = null;
    let placed = false;
    let frame = 0;
    let lastAnchor = '';
    const observed = new Set<Element>();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => run());
    const run = () => {
      for (const el of [anchorRef.current, floatingRef.current]) {
        if (el && observer && !observed.has(el)) {
          observer.observe(el);
          observed.add(el);
        }
      }
      const next = compute();
      if (next) setState((prev) => (sameState(prev, next) ? prev : next));
      placed = next !== null;
    };
    run();
    // Follow the anchor when it moves without a scroll or resize event (layout shifts, animations).
    const watch = () => {
      const anchor = anchorRef.current;
      if (anchor) {
        const r = anchor.getBoundingClientRect();
        const key = `${r.top} ${r.left} ${r.width} ${r.height}`;
        if (!placed || key !== lastAnchor) {
          lastAnchor = key;
          run();
        }
      }
      frame = requestAnimationFrame(watch);
    };
    frame = requestAnimationFrame(watch);
    window.addEventListener('resize', run);
    window.addEventListener('scroll', run, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', run);
      window.removeEventListener('scroll', run, true);
      observer?.disconnect();
    };
  }, [open, compute, placement, anchorRef, floatingRef]);

  const requestedMin = Math.max(minWidth ?? 0, matchWidth ? state.anchorWidth : 0);
  const style = {
    position: 'fixed',
    top: state.top,
    left: state.left,
    visibility: state.positioned ? 'visible' : 'hidden',
    minWidth: requestedMin > 0 ? Math.min(requestedMin, state.availableWidth) : undefined,
    '--ixa-floating-available-width': `${state.availableWidth}px`,
    '--ixa-floating-available-height': `${state.availableHeight}px`,
  } as CSSProperties;

  return {
    style,
    placement: state.positioned ? state.placement : placement,
    positioned: state.positioned,
    arrowOffset: state.arrowOffset,
    anchorHidden: state.anchorHidden,
  };
}
