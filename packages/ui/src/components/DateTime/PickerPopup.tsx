import { useEffect, useMemo, useRef } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode, RefObject } from 'react';
import { Portal } from '../../utils/Portal';
import { cx } from '../../utils/cx';
import { getFocusable, mergeRefs, useIsoLayoutEffect, useLatest } from '../../utils/hooks';
import { useFloatingPosition } from '../../utils/position';
import type { Placement } from '../../utils/position';
import styles from './DateTime.module.css';

/** Why a picker popup asks to close. */
export type PopupCloseReason = 'escape' | 'outside' | 'focusout' | 'tab';

/** Open popups, oldest first. A popup opened later (a month list in a date picker in a date
 * input's dropdown) counts as inside the ones opened before it. */
const openLayers: HTMLElement[] = [];

/** Whether `target` is inside `popup` or a popup opened after it. */
export function isInsideLayer(popup: HTMLElement | null, target: Node | null): boolean {
  if (!popup || !target) return false;
  if (popup.contains(target)) return true;
  const index = openLayers.indexOf(popup);
  return index !== -1 && openLayers.slice(index + 1).some((layer) => layer.contains(target));
}

export interface PickerPopupProps {
  open: boolean;
  /** Element the popup is placed against. */
  anchorRef: RefObject<HTMLElement | null>;
  /** Elements that belong to the popup for outside clicks, focus and Escape (the field or trigger). */
  ownerRefs?: Array<RefObject<HTMLElement | null>>;
  /** Asked to close: Escape, a press outside, focus moving out, or Tab out of a popup without a trap. */
  onClose: (reason: PopupCloseReason) => void;
  placement?: Placement;
  /**
   * Moves focus into the popup once it is placed: true for the first focusable element, or a
   * function that returns the element. Read when the popup opens.
   */
  autoFocus?: boolean | ((popup: HTMLElement) => HTMLElement | null | undefined);
  /** Keep Tab and Shift+Tab inside the popup (iX dropdown focus trap). Default true. */
  trapFocus?: boolean;
  /** No padding (iX date dropdown). */
  flush?: boolean;
  /** Scroll inside the viewport space when the content is taller (default true). */
  scroll?: boolean;
  role?: string;
  'aria-label'?: string;
  id?: string;
  className?: string;
  style?: CSSProperties;
  popupRef?: RefObject<HTMLDivElement | null>;
  /** Minimum width in px. */
  minWidth?: number;
  children: ReactNode;
}

/**
 * The floating surface a picker opens in (iX ix-dropdown): portaled, placed against its anchor
 * (flipping and staying in the viewport), closed by Escape, a press outside and focus moving
 * out. Popups nest: one opened from inside another counts as part of it.
 */
export function PickerPopup({
  open,
  anchorRef,
  ownerRefs,
  onClose,
  placement = 'bottom-start',
  autoFocus,
  trapFocus = true,
  flush,
  scroll = true,
  role,
  id,
  className,
  style,
  popupRef,
  minWidth,
  children,
  ...rest
}: PickerPopupProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const floating = useFloatingPosition(open, anchorRef, ref, placement, { offset: 0, minWidth });
  const onCloseRef = useLatest(onClose);
  const ownersRef = useLatest(ownerRefs ?? []);
  const autoFocusRef = useLatest(autoFocus);
  const focused = useRef(false);
  // One close request per opening: a press outside that also moves focus asks only once.
  const closeRequested = useRef(false);
  const mergedRef = useMemo(() => (popupRef ? mergeRefs(ref, popupRef) : ref), [popupRef]);

  const isInside = (target: Node | null) =>
    isInsideLayer(ref.current, target) || ownersRef.current.some((owner) => owner.current?.contains(target ?? null));
  const requestClose = (reason: PopupCloseReason) => {
    if (closeRequested.current) return;
    closeRequested.current = true;
    onCloseRef.current(reason);
  };

  // Register as a layer while open, so popups opened from inside count as inside.
  useIsoLayoutEffect(() => {
    const node = ref.current;
    if (!open || !node) return;
    openLayers.push(node);
    return () => {
      const index = openLayers.indexOf(node);
      if (index !== -1) openLayers.splice(index, 1);
    };
  }, [open]);

  // Presses and focus anywhere outside, and Escape on the owners (the field keeps focus while open).
  useEffect(() => {
    if (!open) return;
    closeRequested.current = false;
    const onPointer = (event: PointerEvent) => {
      if (!isInside(event.target as Node | null)) requestClose('outside');
    };
    const onFocusIn = (event: FocusEvent) => {
      if (!isInside(event.target as Node | null)) requestClose('focusout');
    };
    const onOwnerKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      event.preventDefault();
      requestClose('escape');
    };
    const owners = ownersRef.current.map((owner) => owner.current).filter((el): el is HTMLElement => !!el);
    document.addEventListener('pointerdown', onPointer, true);
    document.addEventListener('focusin', onFocusIn);
    for (const owner of owners) owner.addEventListener('keydown', onOwnerKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer, true);
      document.removeEventListener('focusin', onFocusIn);
      for (const owner of owners) owner.removeEventListener('keydown', onOwnerKey);
    };
    // isInside and requestClose only read refs.
  }, [open, onCloseRef, ownersRef]);

  // Move focus in once placed: a hidden element can't take focus.
  useEffect(() => {
    if (!open) {
      focused.current = false;
      return;
    }
    const node = ref.current;
    if (!floating.positioned || focused.current || !node) return;
    focused.current = true;
    const wanted = autoFocusRef.current;
    if (!wanted) return;
    const target = typeof wanted === 'function' ? wanted(node) : getFocusable(node)[0];
    (target ?? node).focus({ preventScroll: true });
  }, [open, floating.positioned, autoFocusRef]);

  if (!open) return null;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      event.preventDefault();
      requestClose('escape');
      return;
    }
    if (event.key !== 'Tab' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const node = ref.current;
    if (!node) return;
    if (!trapFocus) {
      // The popup is portaled to the end of the page: Tab returns to the owner instead.
      event.preventDefault();
      event.stopPropagation();
      requestClose('tab');
      return;
    }
    const items = getFocusable(node);
    event.preventDefault();
    event.stopPropagation();
    if (items.length === 0) return;
    const active = document.activeElement as HTMLElement | null;
    let next: HTMLElement | undefined;
    if (active && items.includes(active)) {
      const index = items.indexOf(active);
      next = event.shiftKey ? items[index === 0 ? items.length - 1 : index - 1] : items[(index + 1) % items.length];
    } else if (active && node.contains(active)) {
      // Focus sits on an element Tab doesn't reach (tabindex -1): go to its neighbor in DOM order.
      const after = (el: HTMLElement) => Boolean(active.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
      next = event.shiftKey
        ? ([...items].reverse().find((el) => !after(el)) ?? items[items.length - 1])
        : (items.find(after) ?? items[0]);
    } else {
      next = event.shiftKey ? items[items.length - 1] : items[0];
    }
    next?.focus();
  };

  return (
    <Portal>
      <div
        {...rest}
        ref={mergedRef}
        id={id}
        role={role}
        tabIndex={-1}
        className={cx(styles.popup, flush && styles.popupFlush, scroll && styles.popupScroll, className)}
        style={{ ...floating.style, ...style }}
        onKeyDown={onKeyDown}
      >
        {children}
      </div>
    </Portal>
  );
}
