import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Ref, RefCallback, RefObject } from 'react';
import { isInLayerOrDescendant, layerIdOf } from './Portal';

/**
 * State that a parent can control (`value` + `onChange`) or leave to the component (`defaultValue`).
 */
export function useControllableState<T>(
  value: T | undefined,
  defaultValue: T,
  onChange?: (next: T) => void,
): [T, (next: T) => void] {
  const [inner, setInner] = useState(defaultValue);
  const controlled = value !== undefined;
  const current = controlled ? value : inner;
  const onChangeRef = useLatest(onChange);
  const set = useCallback(
    (next: T) => {
      if (!controlled) setInner(next);
      onChangeRef.current?.(next);
    },
    [controlled, onChangeRef],
  );
  return [current, set];
}

/** A ref that always holds the latest value, for use inside effects and stable callbacks. */
export function useLatest<T>(value: T): RefObject<T> {
  const ref = useRef(value);
  useIsoLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}

export const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Combines several refs into one callback ref. React 19 callback refs may return a cleanup
 * function: the merged ref collects them and returns one cleanup that runs them all, and sets
 * object refs (and calls callback refs without a cleanup) back to null. Create it once per set
 * of refs (useMemo), or React detaches and re-attaches every ref on each render.
 */
export function mergeRefs<T>(...refs: Array<Ref<T> | undefined>): RefCallback<T> {
  return (node) => {
    if (node === null) {
      // Only reached when called by hand: React calls the returned cleanup instead.
      for (const ref of refs) setRef(ref, null);
      return undefined;
    }
    const cleanups: Array<() => void> = [];
    for (const ref of refs) {
      if (typeof ref === 'function') {
        const cleanup = ref(node);
        cleanups.push(typeof cleanup === 'function' ? cleanup : () => ref(null));
      } else if (ref) {
        setRef(ref, node);
        cleanups.push(() => setRef(ref, null));
      }
    }
    return () => {
      for (const cleanup of cleanups) cleanup();
    };
  };
}

function setRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === 'function') ref(value);
  else if (ref) (ref as { current: T | null }).current = value;
}

/** Calls `handler` on Escape and on pointer-down outside every given element while `active`. */
export function useDismiss(
  active: boolean,
  refs: Array<RefObject<HTMLElement | null>>,
  handler: (reason: 'escape' | 'outside') => void,
): void {
  const handlerRef = useLatest(handler);
  const refsRef = useLatest(refs);
  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        handlerRef.current('escape');
      }
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      const elements = refsRef.current.map((r) => r.current).filter((el): el is HTMLElement => el !== null);
      if (elements.some((el) => el.contains(target))) return;
      // A press in an overlay opened from inside one of ours (a menu in this popover) is inside.
      const ownLayers = elements.map((el) => layerIdOf(el)).filter((id): id is string => id !== null);
      if (ownLayers.some((id) => isInLayerOrDescendant(target, id) && layerIdOf(target) !== id)) return;
      handlerRef.current('outside');
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer, true);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer, true);
    };
  }, [active, handlerRef, refsRef]);
}

/** Tracks an element's content-box size. */
export function useElementSize<T extends HTMLElement>(): [RefCallback<T>, { width: number; height: number }] {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const observer = useRef<ResizeObserver | null>(null);
  const ref = useCallback((node: T | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!node) return;
    const measure = () => {
      const rect = node.getBoundingClientRect();
      setSize((prev) =>
        Math.round(prev.width) === Math.round(rect.width) && Math.round(prev.height) === Math.round(rect.height)
          ? prev
          : { width: rect.width, height: rect.height },
      );
    };
    measure();
    observer.current = new ResizeObserver(measure);
    observer.current.observe(node);
  }, []);
  return [ref, size];
}

/** Whether a media query matches, kept current. */
export function useMediaQuery(query: string): boolean {
  const get = () => typeof window !== 'undefined' && window.matchMedia(query).matches;
  const [matches, setMatches] = useState(get);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);
  return matches;
}

/* ------------------------------------------------------------------------------------------ */
/* Focus                                                                                       */
/* ------------------------------------------------------------------------------------------ */

const NOT_REMOVED = ':not([tabindex="-1"])';
const FOCUSABLE = [
  `a[href]${NOT_REMOVED}`,
  `area[href]${NOT_REMOVED}`,
  `button:not([disabled])${NOT_REMOVED}`,
  `input:not([disabled]):not([type="hidden"])${NOT_REMOVED}`,
  `select:not([disabled])${NOT_REMOVED}`,
  `textarea:not([disabled])${NOT_REMOVED}`,
  `iframe${NOT_REMOVED}`,
  `summary${NOT_REMOVED}`,
  `[contenteditable=""]${NOT_REMOVED}`,
  `[contenteditable="true"]${NOT_REMOVED}`,
  '[tabindex]:not([tabindex="-1"]):not([disabled])',
].join(', ');

/** jsdom and other environments without layout give every element an empty box. */
function hasLayout(): boolean {
  return document.documentElement.getClientRects().length > 0;
}

function isVisible(el: HTMLElement): boolean {
  if (typeof el.checkVisibility === 'function') return el.checkVisibility({ visibilityProperty: true });
  if (el.getClientRects().length > 0) return true;
  if (hasLayout()) return false;
  // No layout engine (tests): fall back to the hidden attribute and computed display.
  for (let node: HTMLElement | null = el; node; node = node.parentElement) {
    if (node.hidden || window.getComputedStyle(node).display === 'none') return false;
  }
  return window.getComputedStyle(el).visibility !== 'hidden';
}

/** Radio groups are one tab stop: keep the checked radio, or the first one when none is checked. */
function isRadioTabStop(el: HTMLElement, all: HTMLElement[]): boolean {
  if (!(el instanceof HTMLInputElement) || el.type !== 'radio' || !el.name) return true;
  if (el.checked) return true;
  const group = all.filter(
    (other): other is HTMLInputElement =>
      other instanceof HTMLInputElement && other.type === 'radio' && other.name === el.name && other.form === el.form,
  );
  return !group.some((radio) => radio.checked) && group[0] === el;
}

/** The elements inside `container` that Tab reaches, in DOM order. */
export function getFocusable(container: HTMLElement): HTMLElement[] {
  const all = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => !el.closest('[inert]') && isVisible(el),
  );
  return all.filter((el) => isRadioTabStop(el, all));
}

interface FocusTrapEntry {
  container: HTMLElement;
  /** Gets focus back when this trap closes. */
  previous: HTMLElement | null;
  /** The last element inside that had focus, to return to when focus strays. */
  lastFocused: HTMLElement | null;
}

/** Open traps, oldest first. Only the last (topmost) one is enforced. */
const focusTraps: FocusTrapEntry[] = [];

/**
 * Regions marked with this attribute may hold focus while a trap is open. The toast region has
 * it, so a toast's Undo or Close button stays reachable (by mouse, screen reader or a skip key)
 * while a dialog is open. Tab and Shift+Tab still cycle inside the dialog only.
 */
export const FOCUS_ALLOW_ATTRIBUTE = 'data-ixa-focus-allow';


/**
 * Focus may leave the topmost trap only for an allowed region (the toasts), or for an overlay
 * opened from inside the trap: menus, list boxes and pickers whose layer chain includes the
 * dialog's layer. An unrelated overlay that happens to sit later in the page does not count.
 */
function isAllowedOutside(target: Element, trap: FocusTrapEntry): boolean {
  if (target.closest(`[${FOCUS_ALLOW_ATTRIBUTE}]`)) return true;
  const own = layerIdOf(trap.container);
  if (!own || layerIdOf(target) === own) return false;
  return isInLayerOrDescendant(target, own);
}

function focusEdge(trap: FocusTrapEntry, edge: 'first' | 'last'): void {
  const items = getFocusable(trap.container);
  const target = (edge === 'first' ? items[0] : items[items.length - 1]) ?? trap.container;
  target.focus({ preventScroll: true });
}

function focusInside(trap: FocusTrapEntry): void {
  const last = trap.lastFocused;
  if (last && last.isConnected && trap.container.contains(last)) last.focus({ preventScroll: true });
  else focusEdge(trap, 'first');
}

function onTrapFocusIn(event: FocusEvent): void {
  const trap = focusTraps[focusTraps.length - 1];
  const target = event.target;
  if (!trap || !(target instanceof HTMLElement)) return;
  if (trap.container.contains(target)) {
    trap.lastFocused = target;
    return;
  }
  if (isAllowedOutside(target, trap)) return;
  const from = event.relatedTarget;
  if (from instanceof Node && trap.container.contains(from)) {
    // Tabbed past an edge: wrap around in the direction of travel.
    const forward = Boolean(trap.container.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING);
    focusEdge(trap, forward ? 'first' : 'last');
  } else {
    focusInside(trap);
  }
}

function onTrapKeyDown(event: KeyboardEvent): void {
  if (event.key !== 'Tab' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  const trap = focusTraps[focusTraps.length - 1];
  if (!trap) return;
  const { container } = trap;
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || !container.contains(active)) {
    // A menu or the toast region above the dialog handles its own Tab.
    if (active instanceof Element && active !== document.body && isAllowedOutside(active, trap)) return;
    event.preventDefault();
    focusEdge(trap, event.shiftKey ? 'last' : 'first');
    return;
  }
  const items = getFocusable(container);
  if (items.length === 0) {
    event.preventDefault();
    container.focus({ preventScroll: true });
    return;
  }
  const first = items[0]!;
  const last = items[items.length - 1]!;
  let next: HTMLElement | undefined;
  if (active === container) next = event.shiftKey ? last : first;
  else if (!items.includes(active)) {
    // Focus sits on an element Tab doesn't reach (tabindex="-1"): go to its neighbor in DOM order.
    const after = (el: HTMLElement) => Boolean(active.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
    next = event.shiftKey ? ([...items].reverse().find((el) => !after(el)) ?? last) : (items.find(after) ?? first);
  } else if (event.shiftKey && active === first) next = last;
  else if (!event.shiftKey && active === last) next = first;
  if (next) {
    event.preventDefault();
    next.focus({ preventScroll: true });
  }
}

function pushFocusTrap(trap: FocusTrapEntry): void {
  if (focusTraps.length === 0) {
    document.addEventListener('focusin', onTrapFocusIn);
    document.addEventListener('keydown', onTrapKeyDown);
  }
  focusTraps.push(trap);
}

function popFocusTrap(trap: FocusTrapEntry): void {
  const index = focusTraps.indexOf(trap);
  if (index === -1) return;
  const wasTop = index === focusTraps.length - 1;
  focusTraps.splice(index, 1);
  // Traps opened from inside this one now give focus back to where this one would have.
  for (const above of focusTraps.slice(index)) {
    if (above.previous && trap.container.contains(above.previous)) above.previous = trap.previous;
  }
  if (focusTraps.length === 0) {
    document.removeEventListener('focusin', onTrapFocusIn);
    document.removeEventListener('keydown', onTrapKeyDown);
  }
  if (!wasTop) return;
  const next = focusTraps[focusTraps.length - 1];
  const target = trap.previous;
  if (target && target.isConnected && (!next || next.container.contains(target))) target.focus({ preventScroll: true });
  else if (next) focusInside(next);
}

/**
 * Keeps keyboard focus inside `ref` while `active`, focuses the first focusable element (or
 * `initialFocus`) on open, and gives focus back to the previously focused element on close.
 *
 * Traps stack: only the most recently opened one (a modal over a drawer) holds focus, and closing
 * them in any order gives focus back sensibly. Focus that moves outside by any means (Tab, a
 * click, a screen reader) is pulled back, except into layers opened from inside the trap
 * (menus, list boxes) and regions marked `data-ixa-focus-allow` (the toast region).
 */
export function useFocusTrap(
  active: boolean,
  ref: RefObject<HTMLElement | null>,
  initialFocus?: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    if (!active) return;
    const container = ref.current;
    if (!container) return;
    const focused = document.activeElement;
    const trap: FocusTrapEntry = {
      container,
      previous: focused instanceof HTMLElement && focused !== document.body ? focused : null,
      lastFocused: null,
    };
    pushFocusTrap(trap);
    const first = initialFocus?.current ?? getFocusable(container)[0] ?? container;
    first.focus({ preventScroll: true });
    return () => popFocusTrap(trap);
  }, [active, ref, initialFocus]);
}

/* ------------------------------------------------------------------------------------------ */
/* Scroll lock                                                                                 */
/* ------------------------------------------------------------------------------------------ */

let scrollLocks = 0;
let savedBodyStyle: { overflow: string; paddingRight: string } | null = null;

/**
 * Locks page scrolling and returns the release function. Locks are counted: the body styles are
 * saved by the first lock and put back only when the last one is released, in any order.
 */
export function lockScroll(): () => void {
  const { body, documentElement } = document;
  if (scrollLocks === 0) {
    savedBodyStyle = { overflow: body.style.overflow, paddingRight: body.style.paddingRight };
    const scrollbar = documentElement.clientWidth > 0 ? window.innerWidth - documentElement.clientWidth : 0;
    if (scrollbar > 0) {
      const padding = parseFloat(window.getComputedStyle(body).paddingRight) || 0;
      body.style.paddingRight = `${padding + scrollbar}px`;
    }
    body.style.overflow = 'hidden';
  }
  scrollLocks += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    scrollLocks -= 1;
    if (scrollLocks === 0 && savedBodyStyle) {
      body.style.overflow = savedBodyStyle.overflow;
      body.style.paddingRight = savedBodyStyle.paddingRight;
      savedBodyStyle = null;
    }
  };
}

/** Locks page scrolling while `active` (for modals and drawers). Stacked locks are counted. */
export function useScrollLock(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    return lockScroll();
  }, [active]);
}
