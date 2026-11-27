import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode, RefObject } from 'react';
import { Portal } from '../utils/Portal';
import { cx } from '../utils/cx';
import { useDismiss, useIsoLayoutEffect } from '../utils/hooks';
import styles from './MenuFlyout.module.css';

const VIEWPORT_MARGIN = 8;

export interface MenuFlyoutProps {
  open: boolean;
  /** The element the flyout opens next to (iX placement right-start). */
  anchorRef: RefObject<HTMLElement | null>;
  /** Gap to the anchor's right edge in px (iX: 3 for categories, 16 for the avatar). */
  offset?: number;
  onClose: (reason: 'escape' | 'outside' | 'tab' | 'select') => void;
  /** Accessible name of the menu. */
  label: string;
  id?: string;
  /** Bold heading row above a divider (iX category dropdown header). */
  heading?: ReactNode;
  /** Move focus to the first item when the flyout opens (keyboard opening). */
  focusFirst?: boolean;
  className?: string;
  onPointerEnter?: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerLeave?: (event: PointerEvent<HTMLDivElement>) => void;
  /** Items: elements with role="menuitem". */
  children: ReactNode;
}

/**
 * A dropdown that opens to the right of a menu element: iX's category dropdown in the collapsed
 * menu and the menu avatar's dropdown. Arrow keys, Home and End move between items; Escape
 * closes it and gives focus back to the anchor.
 */
export function MenuFlyout({
  open,
  anchorRef,
  offset = 3,
  onClose,
  label,
  id,
  heading,
  focusFirst,
  className,
  onPointerEnter,
  onPointerLeave,
  children,
}: MenuFlyoutProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [style, setStyle] = useState<CSSProperties>({ top: 0, left: 0, visibility: 'hidden' });

  const update = useCallback(() => {
    const anchor = anchorRef.current;
    const flyout = ref.current;
    if (!anchor || !flyout) return;
    const a = anchor.getBoundingClientRect();
    const height = flyout.offsetHeight;
    const width = flyout.offsetWidth;
    let left = a.right + offset;
    // Not enough room on the right (very narrow screens): open to the left instead.
    if (left + width > window.innerWidth - VIEWPORT_MARGIN) left = Math.max(VIEWPORT_MARGIN, a.left - offset - width);
    const top = Math.max(VIEWPORT_MARGIN, Math.min(a.top, window.innerHeight - VIEWPORT_MARGIN - height));
    setStyle({ top: Math.round(top), left: Math.round(left), visibility: 'visible' });
  }, [anchorRef, offset]);

  useIsoLayoutEffect(() => {
    if (!open) return;
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, update]);

  const items = () => Array.from(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])') ?? []);

  useEffect(() => {
    if (!open || !focusFirst) return;
    const frame = requestAnimationFrame(() => items()[0]?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open, focusFirst]);

  useDismiss(open, [anchorRef, ref], (reason) => {
    onClose(reason);
    if (reason === 'escape') anchorRef.current?.focus();
  });

  if (!open) return null;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const list = items();
    const index = list.indexOf(document.activeElement as HTMLElement);
    const go = (i: number) => list[(i + list.length) % list.length]?.focus();
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        go(index + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        go(index - 1);
        break;
      case 'Home':
        event.preventDefault();
        go(0);
        break;
      case 'End':
        event.preventDefault();
        go(list.length - 1);
        break;
      case 'Tab':
        onClose('tab');
        break;
    }
  };

  return (
    <Portal>
      <div
        ref={ref}
        id={id}
        role="menu"
        aria-label={label}
        className={cx(styles.flyout, className)}
        style={style}
        onKeyDown={onKeyDown}
        onPointerEnter={onPointerEnter}
        onPointerLeave={onPointerLeave}
      >
        {heading && (
          <>
            <div className={styles.heading} aria-hidden="true">
              {heading}
            </div>
            <div role="separator" className={styles.divider} />
          </>
        )}
        <div className={styles.body}>{children}</div>
      </div>
    </Portal>
  );
}
