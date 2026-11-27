import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import type {
  CSSProperties,
  FocusEvent as ReactFocusEvent,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  ReactNode,
  RefCallback,
  RefObject,
} from 'react';
import { Portal } from '../../utils/Portal';
import { cx } from '../../utils/cx';
import { getFocusable, useControllableState, useIsoLayoutEffect, useLatest } from '../../utils/hooks';
import { useFloatingPosition } from '../../utils/position';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import { IconButton } from '../IconButton/IconButton';
import styles from './Popover.module.css';

/** iX: the popover sits 12px from its trigger. */
const POPOVER_OFFSET = 12;
/** iX: hover popovers close this long after the pointer or focus leaves. */
const HOVER_HIDE_DELAY_MS = 150;
/** iX: the spike pokes 6px out of the panel. */
const SPIKE_OFFSET = -6;
const SPIKE_HALF = 6;

export type PopoverPlacement = 'top' | 'bottom' | 'left' | 'right';
export type PopoverTriggerMode = 'click' | 'hover';
/**
 * How the popover closed: `restore` puts focus back on the trigger (Escape, the close button),
 * `release` leaves focus where the user moved it (a click outside, the pointer leaving).
 */
type CloseFocus = 'restore' | 'release';

/** What the trigger's key handler reads; a React or a native keyboard event. */
interface TriggerKeyEvent {
  key: string;
  shiftKey: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  preventDefault: () => void;
}

/** Props to spread onto the element that opens the popover. */
export interface PopoverTriggerProps {
  ref: RefCallback<HTMLElement>;
  'aria-haspopup': 'dialog';
  'aria-expanded': boolean;
  'aria-controls'?: string;
  onClick: (event: ReactMouseEvent<HTMLElement>) => void;
  onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void;
  onMouseEnter: (event: ReactMouseEvent<HTMLElement>) => void;
  onMouseLeave: (event: ReactMouseEvent<HTMLElement>) => void;
  onFocus: (event: ReactFocusEvent<HTMLElement>) => void;
  onBlur: (event: ReactFocusEvent<HTMLElement>) => void;
}

export interface PopoverProps {
  /**
   * Renders the element that toggles the popover; spread the given props onto it (iX `trigger`).
   * Leave it out and pass `anchorRef` to attach the popover to an element rendered elsewhere.
   */
  trigger?: (props: PopoverTriggerProps) => ReactNode;
  /** An element rendered elsewhere that toggles the popover (iX `trigger` given an element). */
  anchorRef?: RefObject<HTMLElement | null>;
  /** iX `show`, controlled. */
  open?: boolean;
  /** Open on first render (uncontrolled). */
  defaultOpen?: boolean;
  /** iX `showChanged`: the popover opened or closed. */
  onOpenChange?: (open: boolean) => void;
  /** iX `placement`: preferred side; it flips when there is no room (default bottom). */
  placement?: PopoverPlacement;
  /** iX `hasSpike`: a 12px spike that points at the trigger. */
  hasSpike?: boolean;
  /**
   * iX `triggerMode`: open on click (default) or while the pointer or focus is on the trigger.
   * In hover mode Tab from the trigger enters the open popover's controls, and Tab past the last
   * one moves on to the control after the trigger.
   */
  triggerMode?: PopoverTriggerMode;
  /** iX `closeOnClickOutside`: close when the user clicks outside the popover and its trigger (default false). */
  closeOnClickOutside?: boolean;
  /** PopoverHeader, PopoverImage, PopoverContent and PopoverFooter, in that order. */
  children?: ReactNode;
  /** Accessible name when there is no PopoverHeader. */
  'aria-label'?: string;
  'aria-labelledby'?: string;
  /** Defaults to `dialog`. */
  role?: string;
  id?: string;
  className?: string;
  /** Overrides, e.g. `{ '--ix-popover-dialog--width': '320px' }`. */
  style?: CSSProperties;
}

interface PopoverContextValue {
  close: (focus?: CloseFocus) => void;
  registerTitle: (id: string | null) => void;
}

const PopoverContext = createContext<PopoverContextValue | null>(null);

/* ------------------------------------------------------------------------------------------ */
/* Open popovers, oldest first: Escape closes the topmost, and opening one closes the others   */
/* unless it was opened from inside them (iX popover controller).                              */
/* ------------------------------------------------------------------------------------------ */

interface OpenPopover {
  element: () => HTMLElement | null;
  anchor: () => HTMLElement | null;
  close: (focus: CloseFocus) => void;
}

const openPopovers: OpenPopover[] = [];

function onDocumentKeyDown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || event.defaultPrevented) return;
  const top = openPopovers[openPopovers.length - 1];
  if (!top) return;
  // A menu or list box opened from inside the popover closes first, on its own.
  const element = top.element();
  const target = event.target;
  if (element && target instanceof Node && !element.contains(target) && inLaterLayer(target, element)) return;
  top.close('restore');
}

function addOpenPopover(entry: OpenPopover): () => void {
  // Opening a popover closes the others, except the ones it was opened from (nested popovers).
  const anchor = entry.anchor();
  for (const other of [...openPopovers]) {
    const element = other.element();
    if (!anchor || !element || !element.contains(anchor)) other.close('release');
  }
  if (openPopovers.length === 0) document.addEventListener('keydown', onDocumentKeyDown);
  openPopovers.push(entry);
  return () => {
    const index = openPopovers.indexOf(entry);
    if (index !== -1) openPopovers.splice(index, 1);
    if (openPopovers.length === 0) document.removeEventListener('keydown', onDocumentKeyDown);
  };
}

/** iX spike: on the side facing the trigger, 6px out, centered on the trigger. */
function spikePosition(side: PopoverPlacement, along: number): CSSProperties {
  switch (side) {
    case 'top':
      return { left: along, bottom: SPIKE_OFFSET };
    case 'bottom':
      return { left: along, top: SPIKE_OFFSET };
    case 'left':
      return { top: along, right: SPIKE_OFFSET };
    case 'right':
      return { top: along, left: SPIKE_OFFSET };
  }
}

/** The child of <body> that holds `node` (a portal layer or the app root). */
function layerOf(node: Node): Node | null {
  let current: Node | null = node;
  while (current && current.parentNode && current.parentNode !== document.body) current = current.parentNode;
  return current && current.parentNode === document.body ? current : null;
}

/** Is `target` in a layer portaled after `own` (a menu, list box or popover opened from inside)? */
function inLaterLayer(target: Node, own: HTMLElement): boolean {
  const ownLayer = layerOf(own);
  const targetLayer = layerOf(target);
  if (!ownLayer || !targetLayer || ownLayer === targetLayer) return false;
  return Boolean(ownLayer.compareDocumentPosition(targetLayer) & Node.DOCUMENT_POSITION_FOLLOWING);
}

/** The control Tab reaches after `anchor` in the page, outside `anchor` and the popover. */
function nextFocusableAfter(anchor: HTMLElement, popover: HTMLElement): HTMLElement | undefined {
  return getFocusable(document.body).find(
    (element) =>
      Boolean(anchor.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) &&
      !anchor.contains(element) &&
      !popover.contains(element),
  );
}

/**
 * A floating panel anchored to a trigger (iX ix-popover): background-3, shadow-40, 4px corners,
 * 400px wide (240 to 600). It opens on click or hover, can show a spike that points at the
 * trigger, flips to the other side when there is no room, and closes on Escape (the topmost one
 * first) and, with `closeOnClickOutside`, on a click outside. In click mode focus moves to its
 * first control, Tab stays inside, and closing gives focus back to the trigger. In hover mode
 * focus stays on the trigger, and the popover's controls follow it in the Tab order.
 */
export function Popover({
  trigger,
  anchorRef: externalAnchorRef,
  open,
  defaultOpen = false,
  onOpenChange,
  placement = 'bottom',
  hasSpike = false,
  triggerMode = 'click',
  closeOnClickOutside = false,
  children,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  role = 'dialog',
  id,
  className,
  style,
}: PopoverProps) {
  const autoId = useId();
  const popoverId = id ?? `ixa-popover-${autoId.replace(/:/g, '')}`;
  const [isOpen, setOpen] = useControllableState(open, defaultOpen, onOpenChange);
  const triggerNode = useRef<HTMLElement | null>(null);
  const anchorRef = useRef<HTMLElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [titleId, setTitleId] = useState<string | null>(null);
  const closeFocus = useRef<CloseFocus | null>(null);
  const focusInside = useRef(false);
  const suppressFocusOpen = useRef(false);
  const hideTimer = useRef<number | undefined>(undefined);

  // The anchor is the rendered trigger, or the element given by anchorRef.
  useIsoLayoutEffect(() => {
    anchorRef.current = trigger ? triggerNode.current : (externalAnchorRef?.current ?? null);
  });
  const triggerRef = useCallback<RefCallback<HTMLElement>>((node) => {
    triggerNode.current = node;
    anchorRef.current = node;
  }, []);

  const floating = useFloatingPosition(isOpen, anchorRef, popoverRef, placement, { offset: POPOVER_OFFSET });

  const clearHide = useCallback(() => {
    window.clearTimeout(hideTimer.current);
    hideTimer.current = undefined;
  }, []);
  useEffect(() => clearHide, [clearHide]);

  const latest = useLatest({ isOpen, setOpen });
  const show = useCallback(() => {
    clearHide();
    if (!latest.current.isOpen) latest.current.setOpen(true);
  }, [clearHide, latest]);
  const close = useCallback(
    (focus: CloseFocus = 'restore') => {
      clearHide();
      if (!latest.current.isOpen) return;
      closeFocus.current = focus;
      latest.current.setOpen(false);
    },
    [clearHide, latest],
  );
  const scheduleHide = useCallback(() => {
    clearHide();
    hideTimer.current = window.setTimeout(() => close('release'), HOVER_HIDE_DELAY_MS);
  }, [clearHide, close]);

  // Register while open: Escape, closing the other popovers.
  useEffect(() => {
    if (!isOpen) return;
    return addOpenPopover({
      element: () => popoverRef.current,
      anchor: () => anchorRef.current,
      close: (focus) => close(focus),
    });
  }, [isOpen, close]);

  // iX hides the popover when its trigger scrolls out of view.
  useEffect(() => {
    if (isOpen && floating.positioned && floating.anchorHidden) close('release');
  }, [isOpen, floating.positioned, floating.anchorHidden, close]);

  // Click mode: move focus to the first control once the popover is placed (a hidden element can't take it).
  const focusedOnOpen = useRef(false);
  useEffect(() => {
    if (!isOpen) {
      focusedOnOpen.current = false;
      return;
    }
    if (triggerMode !== 'click' || !floating.positioned || focusedOnOpen.current) return;
    focusedOnOpen.current = true;
    const popover = popoverRef.current;
    if (!popover) return;
    const first = popover.querySelector<HTMLElement>('[autofocus]') ?? getFocusable(popover)[0];
    if (first) first.focus({ preventScroll: true });
  }, [isOpen, floating.positioned, triggerMode]);

  // Give focus back to the trigger after closing (unless the user moved it elsewhere).
  const wasOpen = useRef(isOpen);
  useEffect(() => {
    if (wasOpen.current && !isOpen) {
      const how = closeFocus.current;
      const active = document.activeElement;
      const lost = !active || active === document.body;
      // Escape and the close button restore focus; a parent closing it does so only if focus was inside.
      if (lost && how !== 'release' && (how === 'restore' || focusInside.current)) {
        suppressFocusOpen.current = true;
        anchorRef.current?.focus({ preventScroll: true });
        suppressFocusOpen.current = false;
      }
      closeFocus.current = null;
      focusInside.current = false;
    }
    wasOpen.current = isOpen;
  }, [isOpen]);

  // iX `closeOnClickOutside`: a press outside the popover, its trigger and layers opened from it.
  useEffect(() => {
    if (!isOpen || !closeOnClickOutside) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      const popover = popoverRef.current;
      if (!(target instanceof Node) || !popover) return;
      if (popover.contains(target) || anchorRef.current?.contains(target)) return;
      if (inLaterLayer(target, popover)) return;
      close('release');
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [isOpen, closeOnClickOutside, close]);

  /* Trigger handlers, shared by the render-prop trigger and an external anchor. */
  const handlers = useLatest({
    click: () => {
      if (triggerMode !== 'click') return;
      if (latest.current.isOpen) close('restore');
      else show();
    },
    keyDown: (event: TriggerKeyEvent) => {
      if (triggerMode === 'hover') {
        // The popover is portaled to the end of the page, so Tab from the trigger would skip it:
        // send focus to its first control instead, as if it came right after the trigger.
        if (event.key !== 'Tab' || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
        const popover = popoverRef.current;
        const first = latest.current.isOpen && popover ? getFocusable(popover)[0] : undefined;
        if (!first) return;
        event.preventDefault();
        first.focus({ preventScroll: true });
        return;
      }
      if (event.key === 'Enter' || event.key === ' ') {
        // iX toggles on keydown; preventing the default stops the button's own click.
        event.preventDefault();
        if (latest.current.isOpen) close('restore');
        else show();
      }
    },
    enter: () => {
      if (triggerMode !== 'hover') return;
      show();
    },
    leave: (event: { relatedTarget: EventTarget | null }) => {
      if (triggerMode !== 'hover') return;
      const related = event.relatedTarget;
      if (related instanceof Node && popoverRef.current?.contains(related)) return;
      scheduleHide();
    },
    focus: () => {
      if (triggerMode !== 'hover' || suppressFocusOpen.current) return;
      show();
    },
    blur: (event: { relatedTarget: EventTarget | null }) => {
      if (triggerMode !== 'hover') return;
      const related = event.relatedTarget;
      if (related instanceof Node && popoverRef.current?.contains(related)) return;
      scheduleHide();
    },
  });

  // An external anchor gets the listeners and the aria attributes directly (as iX does).
  useEffect(() => {
    if (trigger || !externalAnchorRef) return;
    const el = externalAnchorRef.current;
    if (!el) return;
    const onClick = () => handlers.current.click();
    const onKeyDown = (event: KeyboardEvent) => handlers.current.keyDown(event);
    const onEnter = () => handlers.current.enter();
    const onLeave = (event: MouseEvent) => handlers.current.leave(event);
    const onFocus = () => handlers.current.focus();
    const onBlur = (event: FocusEvent) => handlers.current.blur(event);
    el.addEventListener('click', onClick);
    el.addEventListener('keydown', onKeyDown);
    el.addEventListener('mouseenter', onEnter);
    el.addEventListener('mouseleave', onLeave);
    el.addEventListener('focus', onFocus);
    el.addEventListener('focusout', onBlur);
    el.setAttribute('aria-haspopup', 'dialog');
    return () => {
      el.removeEventListener('click', onClick);
      el.removeEventListener('keydown', onKeyDown);
      el.removeEventListener('mouseenter', onEnter);
      el.removeEventListener('mouseleave', onLeave);
      el.removeEventListener('focus', onFocus);
      el.removeEventListener('focusout', onBlur);
      el.removeAttribute('aria-haspopup');
      el.removeAttribute('aria-expanded');
      el.removeAttribute('aria-controls');
    };
  }, [trigger, externalAnchorRef, handlers]);
  useEffect(() => {
    if (trigger || !externalAnchorRef) return;
    const el = externalAnchorRef.current;
    if (!el) return;
    el.setAttribute('aria-expanded', String(isOpen));
    if (isOpen) el.setAttribute('aria-controls', popoverId);
    else el.removeAttribute('aria-controls');
  }, [trigger, externalAnchorRef, isOpen, popoverId]);

  const triggerProps: PopoverTriggerProps = {
    ref: triggerRef,
    'aria-haspopup': 'dialog',
    'aria-expanded': isOpen,
    'aria-controls': isOpen ? popoverId : undefined,
    onClick: () => handlers.current.click(),
    onKeyDown: (event) => handlers.current.keyDown(event),
    onMouseEnter: () => handlers.current.enter(),
    onMouseLeave: (event) => handlers.current.leave(event),
    onFocus: () => handlers.current.focus(),
    onBlur: (event) => handlers.current.blur(event),
  };

  const onPopoverKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    // Keys from layers portaled out of the popover (a menu, a list box) are theirs to handle.
    if (!(event.target instanceof Node) || !event.currentTarget.contains(event.target)) return;
    if (event.key === 'Escape') {
      // Handle it here so a dialog this popover was opened from doesn't close too.
      event.preventDefault();
      event.stopPropagation();
      close('restore');
      return;
    }
    if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
    if (triggerMode === 'hover') {
      // Deliberate deviation from iX, which traps Tab in hover popovers too. A hover popover
      // opens when focus merely passes its trigger, so here it sits in the Tab order right after
      // the trigger instead: Shift+Tab from its first control goes back to the trigger, and Tab
      // past its last control closes it and moves on to the control after the trigger.
      const items = getFocusable(event.currentTarget);
      const anchor = anchorRef.current;
      const active = document.activeElement;
      if (!anchor || items.length === 0) return;
      if (event.shiftKey && active === items[0]) {
        event.preventDefault();
        anchor.focus({ preventScroll: true });
      } else if (!event.shiftKey && active === items[items.length - 1]) {
        const next = nextFocusableAfter(anchor, event.currentTarget);
        // Nothing after the trigger: the browser moves focus out of the page, and losing focus
        // closes the popover after the hover delay.
        if (!next) return;
        event.preventDefault();
        next.focus();
        close('release');
      }
      return;
    }
    // iX traps focus inside an open popover: Tab and Shift+Tab cycle through its controls.
    const items = getFocusable(event.currentTarget);
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    const first = items[0]!;
    const last = items[items.length - 1]!;
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !event.currentTarget.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !event.currentTarget.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  };

  const context = useMemo<PopoverContextValue>(
    () => ({ close: (focus) => close(focus ?? 'restore'), registerTitle: setTitleId }),
    [close],
  );

  const side = floating.placement.split('-')[0] as PopoverPlacement;
  const spikeStyle = hasSpike ? spikePosition(side, floating.arrowOffset - SPIKE_HALF) : undefined;

  return (
    <>
      {trigger?.(triggerProps)}
      {isOpen && (
        <Portal>
          <div
            ref={popoverRef}
            id={popoverId}
            role={role}
            aria-label={ariaLabel}
            aria-labelledby={ariaLabel ? undefined : (ariaLabelledBy ?? titleId ?? undefined)}
            className={cx(styles.popover, hasSpike && styles.withSpike, styles[side], className)}
            style={{ ...floating.style, ...style }}
            data-ixa-popover=""
            onKeyDown={onPopoverKeyDown}
            onFocus={() => {
              focusInside.current = true;
              clearHide();
            }}
            onBlur={(event) => {
              const related = event.relatedTarget;
              if (related instanceof Node && event.currentTarget.contains(related)) return;
              focusInside.current = false;
              if (triggerMode === 'hover' && !(related instanceof Node && anchorRef.current?.contains(related))) {
                scheduleHide();
              }
            }}
            onMouseEnter={() => {
              if (triggerMode === 'hover') clearHide();
            }}
            onMouseLeave={(event) => {
              if (triggerMode !== 'hover') return;
              const related = event.relatedTarget;
              if (related instanceof Node && anchorRef.current?.contains(related)) return;
              scheduleHide();
            }}
          >
            <div className={styles.container}>
              <PopoverContext.Provider value={context}>
                <div className={styles.body}>{children}</div>
              </PopoverContext.Provider>
              {hasSpike && <div className={styles.spike} style={spikeStyle} aria-hidden="true" />}
            </div>
          </div>
        </Portal>
      )}
    </>
  );
}

/** Closes the popover this is rendered in (for buttons in PopoverContent or PopoverFooter). */
export function usePopover(): { close: () => void } | null {
  const context = useContext(PopoverContext);
  return useMemo(() => (context ? { close: () => context.close('restore') } : null), [context]);
}

export interface PopoverHeaderProps {
  /** The title (iX default slot), shown as an h5. */
  children?: ReactNode;
  /** iX `icon`: a decorative icon before the title. */
  icon?: IconName;
  /** iX `iconColor`: a token name (`--si-sys-color-text-warning`) or any CSS color. */
  iconColor?: string;
  /** iX `hideClose`. */
  hideClose?: boolean;
  /** iX `ariaLabelCloseIconButton` (default "Close"). */
  closeLabel?: string;
  /** iX `closeClick`: call `event.preventDefault()` to keep the popover open. */
  onCloseClick?: (event: ReactMouseEvent<HTMLButtonElement>) => void;
  /** iX `additional-items` slot: content beside the title, e.g. a pill. */
  additionalItems?: ReactNode;
  className?: string;
}

/** iX ix-popover-header: icon, h5 title, extra items and a close button, 12px padding. */
export function PopoverHeader({
  children,
  icon,
  iconColor,
  hideClose = false,
  closeLabel = 'Close',
  onCloseClick,
  additionalItems,
  className,
}: PopoverHeaderProps) {
  const context = useContext(PopoverContext);
  const titleId = useId();
  const registerTitle = context?.registerTitle;
  useIsoLayoutEffect(() => {
    if (!registerTitle) return;
    registerTitle(titleId);
    return () => registerTitle(null);
  }, [registerTitle, titleId]);
  const color = iconColor ? (iconColor.startsWith('--') ? `var(${iconColor})` : iconColor) : undefined;
  return (
    <div className={cx(styles.header, className)}>
      {icon && <Icon name={icon} size="lg" className={styles.headerIcon} style={color ? { color } : undefined} />}
      <div className={styles.title}>
        <h2 id={titleId} className={cx(styles.titleText, 'typography-h5')}>
          {children}
        </h2>
      </div>
      {additionalItems != null && additionalItems !== false && (
        <div className={styles.additionalItems}>{additionalItems}</div>
      )}
      {!hideClose && (
        <IconButton
          icon="close"
          label={closeLabel}
          variant="tertiary"
          noTooltip
          className={styles.close}
          onClick={(event) => {
            onCloseClick?.(event);
            if (!event.defaultPrevented) context?.close('restore');
          }}
        />
      )}
    </div>
  );
}

export interface PopoverImageProps {
  /** iX `image`: the image URL. Nothing renders without it. */
  image?: string;
  /** iX `imageAlt`: empty for a decorative image (default). */
  imageAlt?: string;
  className?: string;
}

/** iX ix-popover-image: a full-width image under the header. */
export function PopoverImage({ image, imageAlt = '', className }: PopoverImageProps) {
  if (!image) return null;
  return (
    <div className={cx(styles.image, className)}>
      <img src={image} alt={imageAlt} />
    </div>
  );
}

export interface PopoverContentProps {
  children?: ReactNode;
  /** iX `noPadding`: drop the 12px padding. */
  noPadding?: boolean;
  className?: string;
}

/** iX ix-popover-content: the body, 12px padding, paragraph type; scrolls when the popover is too tall. */
export function PopoverContent({ children, noPadding = false, className }: PopoverContentProps) {
  return <div className={cx(styles.content, noPadding && styles.noPadding, className)}>{children}</div>;
}

export interface PopoverFooterProps {
  /** Actions (iX default slot), aligned to the end. Primary action last. */
  children?: ReactNode;
  /** iX `start` slot: leading content such as a step count. */
  start?: ReactNode;
  /** iX `alignment`: buttons side by side (default) or stacked full width. */
  alignment?: 'horizontal' | 'vertical';
  className?: string;
}

/** iX ix-popover-footer: leading content on the left, actions on the right, 12px padding. */
export function PopoverFooter({ children, start, alignment = 'horizontal', className }: PopoverFooterProps) {
  return (
    <div className={cx(styles.footer, alignment === 'vertical' && styles.vertical, className)}>
      <div className={styles.footerStart}>{start}</div>
      <div className={styles.footerEnd}>{children}</div>
    </div>
  );
}
