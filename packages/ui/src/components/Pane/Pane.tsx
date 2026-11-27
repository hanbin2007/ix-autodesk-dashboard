import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { useControllableState, useElementSize, useFocusTrap, useIsoLayoutEffect } from '../../utils/hooks';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import { IconButton } from '../IconButton/IconButton';
import styles from './Pane.module.css';

/** Where a pane sits: iX `composition` (set by the PaneLayout slot it is placed in). */
export type PaneComposition = 'top' | 'bottom' | 'left' | 'right';
/** iX pane sizes. Pixel sizes are capped to half of the container; percentages are of the container. */
export type PaneSize = '240px' | '320px' | '360px' | '480px' | '600px' | '33%' | '50%';
/** iX `variant`: `inline` pushes the content aside, `floating` expands over it. */
export type PaneVariant = 'inline' | 'floating';
/** iX pane-layout `layout`: which panes get the full length of the layout. */
export type PaneLayoutKind = 'full-vertical' | 'full-horizontal';

/** iX: the collapsed strip is one icon button wide plus 4px on each side (40px). */
const COLLAPSED_SIZE = 'var(--ix-pane--size--collapsed)';

/* ------------------------------------------------------------------------------------------ */
/* Layout context                                                                              */
/* ------------------------------------------------------------------------------------------ */

interface PaneRegistration {
  floating: boolean;
  hideOnCollapse: boolean;
}

interface PaneLayoutContextValue {
  layout: PaneLayoutKind;
  variant: PaneVariant;
  borderless: boolean;
  size: { width: number; height: number };
  panes: Partial<Record<PaneComposition, PaneRegistration>>;
  register: (slot: PaneComposition, info: PaneRegistration | null) => void;
  /** Floating panes register how to collapse themselves, for a click on the content. */
  registerCollapse: (slot: PaneComposition, collapse: (() => void) | null) => void;
}

const PaneLayoutContext = createContext<PaneLayoutContextValue | null>(null);
/** The PaneLayout slot a pane is rendered in. */
const PaneSlotContext = createContext<PaneComposition | null>(null);

function parseTime(value: string): number {
  const text = value.trim();
  if (!text) return 0;
  const number = parseFloat(text);
  if (Number.isNaN(number)) return 0;
  return text.endsWith('ms') ? number : number * 1000;
}

/** iX getExpandPaneSize: px sizes capped to half the container, 33 % / 50 % of it. */
function expandedSize(size: PaneSize, vertical: boolean, parent: { width: number; height: number }): string {
  const reference = vertical ? parent.height : parent.width;
  if (size.endsWith('px')) {
    const px = Number(size.slice(0, -2));
    const half = Math.round(reference / 2);
    return `${half && half < px ? half : px}px`;
  }
  if (!reference) return size;
  return `${Math.round(reference / (size === '50%' ? 2 : 3))}px`;
}

/** The size of the element's parent (a standalone pane is sized against it, as in iX). */
function useParentSize(node: HTMLElement | null, enabled: boolean): { width: number; height: number } {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const parent = node?.parentElement;
    if (!enabled || !parent) return;
    const measure = () => {
      const rect = parent.getBoundingClientRect();
      setSize((prev) =>
        Math.round(prev.width) === Math.round(rect.width) && Math.round(prev.height) === Math.round(rect.height)
          ? prev
          : { width: rect.width, height: rect.height },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    return () => observer.disconnect();
  }, [node, enabled]);
  return size;
}

const ICONS: Record<PaneComposition, { expanded: IconName; collapsed: IconName }> = {
  left: { expanded: 'double-chevron-left', collapsed: 'double-chevron-right' },
  right: { expanded: 'double-chevron-right', collapsed: 'double-chevron-left' },
  bottom: { expanded: 'double-chevron-down', collapsed: 'double-chevron-up' },
  top: { expanded: 'double-chevron-up', collapsed: 'double-chevron-down' },
};

/* ------------------------------------------------------------------------------------------ */
/* Pane                                                                                        */
/* ------------------------------------------------------------------------------------------ */

export interface PaneProps {
  /** iX `heading`: the pane title, an h4. */
  heading?: ReactNode;
  /** iX `icon`: shown before the heading, and in the collapsed strip. */
  icon?: IconName;
  /** iX `ariaLabelIcon`: makes the icon meaningful to screen readers (it is decorative without). */
  iconLabel?: string;
  /** iX `composition`: the edge the pane sits on. Inside a PaneLayout, the slot decides. Default top. */
  composition?: PaneComposition;
  /** iX `variant`. Defaults to the PaneLayout's variant, or inline. */
  variant?: PaneVariant;
  /** iX `size`: the expanded width (left, right) or height (top, bottom). Default 240px. */
  size?: PaneSize;
  /** iX `expanded`, controlled. */
  expanded?: boolean;
  /** Expanded on first render (uncontrolled). */
  defaultExpanded?: boolean;
  /** iX `expandedChanged`. */
  onExpandedChange?: (expanded: boolean) => void;
  /** iX `hideOnCollapse`: no collapsed strip; the pane disappears and shows a close button instead. */
  hideOnCollapse?: boolean;
  /** iX `borderless`. Defaults to what the PaneLayout decides, or false. */
  borderless?: boolean;
  /** iX `noPadding`: drop the left, right and bottom padding of the content. */
  noPadding?: boolean;
  /** iX `closeOnClickOutside`: collapse on a click outside the pane. */
  closeOnClickOutside?: boolean;
  /** iX `header` slot: controls next to the heading (one button high), shown while expanded. */
  header?: ReactNode;
  /** iX `ariaLabelCollapseCloseButton`. Defaults: "Expand pane", "Collapse pane", "Close pane". */
  toggleLabel?: string;
  children?: ReactNode;
  id?: string;
  className?: string;
  style?: CSSProperties;
}

/**
 * A collapsible panel docked to an edge (iX ix-pane). Expanded, it shows a header row (collapse
 * button, icon, h4 heading, header controls) over its content; collapsed, it shrinks to a 40px
 * strip with the expand button, the icon and the heading turned sideways. `inline` panes
 * (background-0, a 1px border toward the content) push the content aside; `floating` panes
 * (background-1, shadow-40) expand over it, trap focus and collapse on Escape. Use it inside a
 * PaneLayout, or on its own in a flex container.
 */
export function Pane({
  heading,
  icon,
  iconLabel,
  composition: compositionProp,
  variant: variantProp,
  size = '240px',
  expanded,
  defaultExpanded = false,
  onExpandedChange,
  hideOnCollapse = false,
  borderless: borderlessProp,
  noPadding = false,
  closeOnClickOutside = false,
  header,
  toggleLabel,
  children,
  id,
  className,
  style,
}: PaneProps) {
  const layout = useContext(PaneLayoutContext);
  const slot = useContext(PaneSlotContext);
  const composition: PaneComposition = slot ?? compositionProp ?? 'top';
  const variant: PaneVariant = variantProp ?? layout?.variant ?? 'inline';
  const floating = variant === 'floating';
  const sideways = composition === 'left' || composition === 'right';

  const [isExpanded, setExpanded] = useControllableState(expanded, defaultExpanded, onExpandedChange);
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const initialFocusRef = useRef<HTMLElement | null>(null);
  const autoId = useId();
  const paneId = id ?? `ixa-pane-${autoId.replace(/:/g, '')}`;
  const headingId = `${paneId}-heading`;
  const contentId = `${paneId}-content`;

  // Sized against the PaneLayout, or the parent element when standalone (iX parent observer).
  const parentSize = useParentSize(host, !layout);
  const reference = layout?.size ?? parentSize;

  // iX shows the content once the expand animation has finished.
  const [showContent, setShowContent] = useState(isExpanded);
  const [animating, setAnimating] = useState(false);
  const firstRun = useRef(true);
  /** The pane's size when it last stood still, to animate from on the next toggle. */
  const settledSize = useRef<number | null>(null);
  useIsoLayoutEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    animateToggle(hostRef.current, sideways, settledSize.current);
    if (!isExpanded) {
      setShowContent(false);
      setAnimating(true);
      const done = window.setTimeout(() => setAnimating(false), mediumTime(hostRef.current));
      return () => window.clearTimeout(done);
    }
    const duration = mediumTime(hostRef.current);
    if (duration === 0) {
      setShowContent(true);
      setAnimating(false);
      return;
    }
    setAnimating(true);
    const done = window.setTimeout(() => {
      setShowContent(true);
      setAnimating(false);
    }, duration);
    return () => window.clearTimeout(done);
  }, [isExpanded]);
  // After every commit (and after the toggle effect above), note the size while no toggle
  // animation runs. A size change from the layout (a resized container) applies at once, as in iX.
  useIsoLayoutEffect(() => {
    const node = hostRef.current;
    if (node && !sizeAnimation(node)) settledSize.current = measure(node, sideways);
  });

  const setHostRef = useCallback((node: HTMLDivElement | null) => {
    hostRef.current = node;
    setHost(node);
  }, []);

  const toggle = useCallback(() => setExpanded(!isExpanded), [setExpanded, isExpanded]);
  const collapse = useCallback(() => {
    if (isExpanded) setExpanded(false);
  }, [isExpanded, setExpanded]);

  // Tell the layout about this pane (padding for floating panes, borders, closing on content click).
  const register = layout?.register;
  const registerCollapse = layout?.registerCollapse;
  useIsoLayoutEffect(() => {
    if (!register || !slot) return;
    register(slot, { floating, hideOnCollapse });
    return () => register(slot, null);
  }, [register, slot, floating, hideOnCollapse]);
  useEffect(() => {
    if (!registerCollapse || !slot || !floating) return;
    registerCollapse(slot, collapse);
    return () => registerCollapse(slot, null);
  }, [registerCollapse, slot, floating, collapse]);

  // iX closeOnClickOutside: a click anywhere outside the pane collapses it. Listen from the next
  // tick so the click that expanded the pane doesn't count.
  useEffect(() => {
    if (!closeOnClickOutside || !isExpanded) return;
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Node && hostRef.current?.contains(target)) return;
      setExpanded(false);
    };
    const timer = window.setTimeout(() => document.addEventListener('click', onClick));
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('click', onClick);
    };
  }, [closeOnClickOutside, isExpanded, setExpanded]);

  // A floating pane traps focus while expanded: on the [autofocus] element or its toggle (iX).
  useIsoLayoutEffect(() => {
    initialFocusRef.current = hostRef.current?.querySelector<HTMLElement>('[autofocus]') ?? toggleRef.current;
  });
  useFocusTrap(floating && isExpanded && showContent, hostRef, initialFocusRef);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // An Escape a control inside already used (closing a group, a menu) isn't for the pane.
    if (floating && isExpanded && event.key === 'Escape' && !event.defaultPrevented) {
      event.preventDefault();
      event.stopPropagation();
      setExpanded(false);
    }
  };

  // Borders (iX setPaneBorder): explicit prop, then the layout's choice.
  const hasVisibleLeftPane = !!layout?.panes.left && !layout.panes.left.hideOnCollapse;
  const borderless =
    borderlessProp ??
    (layout
      ? layout.borderless ||
        (floating &&
          layout.layout === 'full-vertical' &&
          hasVisibleLeftPane &&
          (composition === 'top' || composition === 'bottom'))
      : false);

  // Stacking (iX setPaneZIndex): the full-length panes lie over the others.
  const zIndex = layout
    ? layout.layout === 'full-vertical'
      ? sideways
        ? 3
        : 1
      : sideways
        ? 1
        : 3
    : undefined;

  const extent = isExpanded ? expandedSize(size, !sideways, reference) : hideOnCollapse ? '0px' : COLLAPSED_SIZE;
  const hostStyle: CSSProperties = {
    ...(sideways ? { width: extent } : { height: extent }),
    zIndex,
    ...style,
  };

  const closeIcon = isExpanded && hideOnCollapse;
  const label =
    toggleLabel ?? (isExpanded ? (hideOnCollapse ? 'Close pane' : 'Collapse pane') : 'Expand pane');
  const rotate = !isExpanded && sideways;

  return (
    <div
      ref={setHostRef}
      id={paneId}
      className={cx(
        styles.pane,
        floating ? styles.floating : styles.inline,
        sideways ? styles.leftRightHost : styles.topBottomHost,
        !borderless && !floating && styles[`border-${composition}`],
        !borderless && floating && composition !== 'right' && styles.navLeftBorder,
        hideOnCollapse && !isExpanded && styles.notVisible,
        animating && styles.animating,
        className,
      )}
      style={hostStyle}
      data-composition={composition}
      data-expanded={isExpanded || undefined}
      onKeyDown={onKeyDown}
    >
      <aside
        aria-labelledby={heading != null ? headingId : undefined}
        className={cx(sideways ? styles.leftRight : styles.topBottom, isExpanded && styles.expanded)}
      >
        <div
          className={cx(
            styles.titleBar,
            hideOnCollapse ? styles.titleHideOnCollapse : showContent ? styles.titleFinished : styles.title,
            !hideOnCollapse && isExpanded && styles.titleExpanded,
            !hideOnCollapse && styles.headerGap,
          )}
        >
          <IconButton
            ref={toggleRef}
            icon={closeIcon ? 'close' : isExpanded ? ICONS[composition].expanded : ICONS[composition].collapsed}
            iconColor={closeIcon ? '--si-sys-color-text-secondary' : undefined}
            variant="subtle-tertiary"
            label={label}
            aria-expanded={isExpanded}
            aria-controls={contentId}
            className={styles.toggle}
            onClick={toggle}
          />
          <div className={cx(styles.titleText, rotate && styles.rotate, rotate && styles[`rotate-${composition}`])}>
            {icon && <Icon name={icon} size="md" label={iconLabel} className={styles.paneIcon} />}
            {heading != null && (
              <span id={headingId} className={cx(styles.heading, 'typography-h4')}>
                {heading}
              </span>
            )}
            {isExpanded && header != null && header !== false && <div className={styles.slotHeader}>{header}</div>}
          </div>
        </div>
        <div id={contentId} className={cx(styles.content, noPadding && styles.noPadding)} hidden={!showContent}>
          {children}
        </div>
      </aside>
    </div>
  );
}

const SIZE_ANIMATION_ID = 'ixa-pane-size';

function measure(node: HTMLElement, sideways: boolean): number {
  const rect = node.getBoundingClientRect();
  return sideways ? rect.width : rect.height;
}

function sizeAnimation(node: HTMLElement): Animation | undefined {
  return node.getAnimations?.().find((a) => a.id === SIZE_ANIMATION_ID && a.playState === 'running');
}

/**
 * iX animateVerticalFadeIn / animateHorizontalFadeIn: on expand or collapse only, the width (left,
 * right) or height (top, bottom) moves from the old size to the new one over the medium time with
 * ease-out-quad. The new size is already applied; the animation runs on top of it. A toggle while
 * one runs starts from where it is. Reduced motion (time 0) skips it.
 */
function animateToggle(node: HTMLElement | null, sideways: boolean, settled: number | null): void {
  if (!node || typeof node.animate !== 'function') return;
  const running = sizeAnimation(node);
  // A running animation overrides the size, so measuring now gives where the pane is.
  const from = running ? measure(node, sideways) : settled;
  running?.cancel();
  const duration = mediumTime(node);
  const to = measure(node, sideways);
  if (from === null || duration === 0 || Math.abs(from - to) < 1) return;
  const property = sideways ? 'width' : 'height';
  node.animate([{ [property]: `${from}px` }, { [property]: `${to}px` }], {
    id: SIZE_ANIMATION_ID,
    duration,
    easing: 'cubic-bezier(0.33, 0.67, 0.67, 1)',
  });
}

function mediumTime(node: HTMLElement | null): number {
  if (!node || typeof window === 'undefined') return 0;
  return parseTime(window.getComputedStyle(node).getPropertyValue('--theme-medium-time'));
}

/* ------------------------------------------------------------------------------------------ */
/* PaneLayout                                                                                  */
/* ------------------------------------------------------------------------------------------ */

export interface PaneLayoutProps {
  /**
   * iX `layout`: `full-vertical` (default) gives the left and right panes the full height;
   * `full-horizontal` gives the top and bottom panes the full width.
   */
  layout?: PaneLayoutKind;
  /** iX `variant`: the default for every pane in the layout. */
  variant?: PaneVariant;
  /** iX `borderless`: no pane borders. */
  borderless?: boolean;
  /** A Pane for each edge (iX slots left, right, top, bottom). */
  left?: ReactNode;
  right?: ReactNode;
  top?: ReactNode;
  bottom?: ReactNode;
  /** The main content (iX `content` slot); it scrolls on its own. */
  children?: ReactNode;
  className?: string;
  /** Class for the content area. */
  contentClassName?: string;
  style?: CSSProperties;
}

/**
 * Arranges panes around a content area (iX ix-pane-layout). It fills its container: give the
 * parent a height. Inline panes take their room from the content; floating panes lie over it
 * (the content keeps a 40px gutter for the collapsed strip) and collapse when the content is clicked.
 */
export function PaneLayout({
  layout = 'full-vertical',
  variant = 'inline',
  borderless = false,
  left,
  right,
  top,
  bottom,
  children,
  className,
  contentClassName,
  style,
}: PaneLayoutProps) {
  const [rootRef, size] = useElementSize<HTMLDivElement>();
  const [panes, setPanes] = useState<Partial<Record<PaneComposition, PaneRegistration>>>({});
  const collapsers = useRef(new Map<PaneComposition, () => void>());

  const register = useCallback((slot: PaneComposition, info: PaneRegistration | null) => {
    setPanes((prev) => {
      const current = prev[slot];
      if (info === null) {
        if (!current) return prev;
        const next = { ...prev };
        delete next[slot];
        return next;
      }
      if (current && current.floating === info.floating && current.hideOnCollapse === info.hideOnCollapse) return prev;
      return { ...prev, [slot]: info };
    });
  }, []);
  const registerCollapse = useCallback((slot: PaneComposition, collapse: (() => void) | null) => {
    if (collapse) collapsers.current.set(slot, collapse);
    else collapsers.current.delete(slot);
  }, []);

  const context = useMemo<PaneLayoutContextValue>(
    () => ({ layout, variant, borderless, size, panes, register, registerCollapse }),
    [layout, variant, borderless, size, panes, register, registerCollapse],
  );

  const given: Record<PaneComposition, ReactNode> = { left, right, top, bottom };
  const isFloating = (slot: PaneComposition) => !!panes[slot]?.floating;
  // iX hasPadding: a floating pane with a collapsed strip keeps a 40px gutter free.
  const hasPadding = (slot: PaneComposition) => !!panes[slot] && panes[slot]!.floating && !panes[slot]!.hideOnCollapse;

  const renderSlot = (slot: PaneComposition) => {
    const node = given[slot];
    if (node == null || node === false) return null;
    return (
      <div key={slot} className={cx(styles.slot, isFloating(slot) && styles[`absolute-${slot}`])} data-slot={slot}>
        <PaneSlotContext.Provider value={slot}>{node}</PaneSlotContext.Provider>
      </div>
    );
  };

  const content = (
    <div
      className={cx(styles.layoutContent, contentClassName)}
      onClick={() => {
        for (const collapse of collapsers.current.values()) collapse();
      }}
    >
      {children}
    </div>
  );

  const row = (inner: ReactNode) => (
    <div
      className={cx(styles.row, hasPadding('left') && styles.paddingLeft, hasPadding('right') && styles.paddingRight)}
    >
      {renderSlot('left')}
      {inner}
      {renderSlot('right')}
    </div>
  );
  const col = (inner: ReactNode) => (
    <div
      className={cx(styles.col, hasPadding('top') && styles.paddingTop, hasPadding('bottom') && styles.paddingBottom)}
    >
      {renderSlot('top')}
      {inner}
      {renderSlot('bottom')}
    </div>
  );

  return (
    <PaneLayoutContext.Provider value={context}>
      <div ref={rootRef} className={cx(styles.paneLayout, className)} style={style} data-layout={layout}>
        {layout === 'full-vertical' ? row(col(content)) : col(row(content))}
      </div>
    </PaneLayoutContext.Provider>
  );
}
