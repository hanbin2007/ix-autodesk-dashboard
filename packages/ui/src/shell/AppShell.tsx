import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { MouseEvent, ReactNode, RefObject } from 'react';
import { cx } from '../utils/cx';
import { useIsoLayoutEffect, useLatest, useMediaQuery } from '../utils/hooks';
import styles from './AppShell.module.css';

/**
 * iX application breakpoints (ix utils/breakpoints):
 * - sm, up to 48em (768px): the menu hides behind the header's menu button and opens as an overlay.
 * - md, up to 80em (1280px): the collapsed menu is a rail; expanded, it floats over the content.
 * - lg, from 80.0625em: the menu is pinned and pushes the content when it expands.
 */
export type ShellBreakpoint = 'sm' | 'md' | 'lg';

/**
 * How the content area behaves:
 * - page (default): iX ix-content. Padded, and the page scrolls as a whole.
 * - fill: the content is exactly the space under the header and beside the menu, with no padding
 *   and no page scroll, for a PaneLayout that runs edge to edge (iX puts ix-pane-layout straight
 *   into ix-application). Its parts scroll on their own. On sm it falls back to page, because
 *   panes don't fit a phone; render a stacked layout there (useAppShell().breakpoint).
 */
export type ShellContentLayout = 'page' | 'fill';

export const SHELL_MEDIA_QUERIES = {
  sm: '(max-width: 48em)',
  lg: '(min-width: 80.0625em)',
} as const;

interface MenuOptions {
  /** iX `pinned`: the menu always pushes the content, whatever the screen width. */
  pinned: boolean;
  /** iX `start-expanded`: expanded at first on the lg breakpoint. */
  startExpanded: boolean;
}

export interface ShellMenuRegistration extends Partial<MenuOptions> {
  onExpandedChange?: (expanded: boolean) => void;
}

export interface ShellContextValue {
  /** The current iX breakpoint (lg when the menu is pinned). */
  breakpoint: ShellBreakpoint;
  /** The menu pushes the content and stays open on navigation (lg, or `pinned`). */
  pinned: boolean;
  /** The menu shows its labels: wide on md/lg, open on sm. */
  navExpanded: boolean;
  setNavExpanded: (expanded: boolean) => void;
  /** Expands or collapses the menu (opens or closes it on sm). */
  toggleNav: () => void;
  /** md/lg: the menu is the icon rail. */
  navCollapsed: boolean;
  setNavCollapsed: (collapsed: boolean) => void;
  /** sm: the menu lives behind the header's menu button. */
  isCompactLayout: boolean;
  /** sm: the menu overlay is open. */
  mobileNavOpen: boolean;
  setMobileNavOpen: (open: boolean) => void;
  /** id of the menu's <nav>, for aria-controls. */
  menuId: string;
  /** @internal The <nav> element, so Escape can tell whether focus is inside it. */
  navRef: RefObject<HTMLElement | null>;
  /** @internal Called by <SideNav> with its iX menu options. */
  registerMenu: (options: ShellMenuRegistration) => void;
  /** @internal <SideNav> marks the content as covered by its settings/about overlay. */
  setContentCovered: (covered: boolean) => void;
}

const ShellContext = createContext<ShellContextValue | null>(null);

export function useAppShell(): ShellContextValue {
  const context = useContext(ShellContext);
  if (!context) throw new Error('useAppShell must be used inside <AppShell>.');
  return context;
}

export interface AppShellProps {
  /** Usually an <AppHeader>. */
  header: ReactNode;
  /** Usually a <SideNav>. */
  nav: ReactNode;
  children: ReactNode;
  /** Remembers the expanded state of the pinned (lg) menu under this localStorage key. */
  storageKey?: string;
  /** Changes when the route changes; closes the menu unless it is pinned. */
  locationKey?: string;
  /** iX `force-breakpoint`: use this layout whatever the screen width. */
  forceBreakpoint?: ShellBreakpoint;
  /** iX `bottom` slot: a page footer under the content, with its own skip link. */
  footer?: ReactNode;
  /** `fill` for an edge-to-edge PaneLayout page; see ShellContentLayout. Default page. */
  contentLayout?: ShellContentLayout;
  /** Text of the skip link to the main content. */
  skipToMainLabel?: string;
  /** Text of the skip link to the footer. */
  skipToFooterLabel?: string;
}

function readStored(key: string): boolean | undefined {
  try {
    const value = window.localStorage.getItem(key);
    return value === 'expanded' ? true : value === 'collapsed' ? false : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The iX application frame: the application header across the top, the menu on the left and
 * the content on the canvas (background-0). It follows iX's three breakpoints (see
 * ShellBreakpoint). The page scrolls as a whole; header and menu stay in place.
 */
export function AppShell({
  header,
  nav,
  children,
  storageKey = 'ixa-ui-nav',
  locationKey,
  forceBreakpoint,
  footer,
  contentLayout = 'page',
  skipToMainLabel = 'Skip to main content',
  skipToFooterLabel = 'Skip to footer',
}: AppShellProps) {
  const menuId = useId();
  const isSm = useMediaQuery(SHELL_MEDIA_QUERIES.sm);
  const isLg = useMediaQuery(SHELL_MEDIA_QUERIES.lg);
  const [options, setOptions] = useState<MenuOptions>({ pinned: false, startExpanded: false });
  const onExpandedChangeRef = useRef<((expanded: boolean) => void) | undefined>(undefined);
  const navRef = useRef<HTMLElement | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);
  const footerRef = useRef<HTMLElement | null>(null);

  const detected: ShellBreakpoint = isLg ? 'lg' : isSm ? 'sm' : 'md';
  const breakpoint: ShellBreakpoint = forceBreakpoint ?? (options.pinned ? 'lg' : detected);
  const pinned = breakpoint === 'lg';

  const [navExpanded, setExpandedState] = useState(() => (breakpoint === 'lg' ? (readStored(storageKey) ?? false) : false));
  const expandedRef = useRef(navExpanded);

  const apply = useCallback((next: boolean) => {
    if (expandedRef.current === next) return;
    expandedRef.current = next;
    setExpandedState(next);
    onExpandedChangeRef.current?.(next);
  }, []);

  const latest = useLatest({ breakpoint, storageKey });
  const setNavExpanded = useCallback(
    (next: boolean) => {
      apply(next);
      // Like a desktop preference, only the pinned menu's state is remembered.
      if (latest.current.breakpoint !== 'lg') return;
      try {
        window.localStorage.setItem(latest.current.storageKey, next ? 'expanded' : 'collapsed');
      } catch {
        // Not remembered when storage is blocked.
      }
    },
    [apply, latest],
  );

  // iX: on every breakpoint change the menu starts collapsed, except on lg with start-expanded.
  useIsoLayoutEffect(() => {
    apply(breakpoint === 'lg' ? (readStored(storageKey) ?? options.startExpanded) : false);
  }, [breakpoint, options.startExpanded, apply, storageKey]);

  // iX closes an unpinned menu when an item is chosen; route changes do the same here.
  const firstLocation = useRef(true);
  useEffect(() => {
    if (firstLocation.current) {
      firstLocation.current = false;
      return;
    }
    if (latest.current.breakpoint === 'lg') return;
    apply(false);
  }, [locationKey, apply, latest]);

  // Escape closes the floating menu (md and sm) and puts focus back on its toggle.
  useEffect(() => {
    if (!navExpanded || pinned) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const target = event.target as Node | null;
      const toggles = Array.from(document.querySelectorAll<HTMLElement>('[data-ixa-nav-toggle]'));
      const fromNav = !!target && !!navRef.current?.contains(target);
      const fromToggle = toggles.some((toggle) => target && toggle.contains(target));
      if (!fromNav && !fromToggle && target !== document.body) return;
      apply(false);
      // One toggle exists per layout: the header's menu button (sm) or the menu's own (md).
      if (fromNav) toggles[0]?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [navExpanded, pinned, apply]);

  const registerMenu = useCallback((registration: ShellMenuRegistration) => {
    onExpandedChangeRef.current = registration.onExpandedChange;
    const next = { pinned: !!registration.pinned, startExpanded: !!registration.startExpanded };
    setOptions((prev) => (prev.pinned === next.pinned && prev.startExpanded === next.startExpanded ? prev : next));
  }, []);

  // The menu's settings/about overlay covers the content: while it is open, the content is inert,
  // so Tab can't reach controls hidden behind it (header and menu stay usable).
  const [contentCovered, setContentCovered] = useState(false);

  const value = useMemo<ShellContextValue>(
    () => ({
      breakpoint,
      pinned,
      navExpanded,
      setNavExpanded,
      toggleNav: () => setNavExpanded(!expandedRef.current),
      navCollapsed: breakpoint !== 'sm' && !navExpanded,
      setNavCollapsed: (collapsed: boolean) => setNavExpanded(!collapsed),
      isCompactLayout: breakpoint === 'sm',
      mobileNavOpen: breakpoint === 'sm' && navExpanded,
      setMobileNavOpen: (open: boolean) => setNavExpanded(open),
      menuId,
      navRef,
      registerMenu,
      setContentCovered,
    }),
    [breakpoint, pinned, navExpanded, setNavExpanded, menuId, registerMenu],
  );

  // iX: a click on the content closes a menu that is not pinned.
  const onContentClick = () => {
    if (!pinned && expandedRef.current) apply(false);
  };

  const skipTo = (ref: RefObject<HTMLElement | null>) => (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    ref.current?.focus();
  };

  return (
    <ShellContext.Provider value={value}>
      <div
        className={cx(
          styles.shell,
          styles[breakpoint],
          navExpanded && styles.navExpanded,
          contentLayout === 'fill' && breakpoint !== 'sm' && styles.fill,
        )}
        data-breakpoint={breakpoint}
      >
        <ul className={styles.skipLinks}>
          <li>
            <a href="#main-content" className={styles.skipLink} onClick={skipTo(mainRef)}>
              {skipToMainLabel}
            </a>
          </li>
          {footer && (
            <li>
              <a href="#ixa-footer" className={styles.skipLink} onClick={skipTo(footerRef)}>
                {skipToFooterLabel}
              </a>
            </li>
          )}
        </ul>
        {header}
        <div className={styles.application}>
          <div className={styles.menuSlot}>{nav}</div>
          <div className={styles.contentArea} onClick={onContentClick} inert={contentCovered || undefined}>
            <main id="main-content" ref={mainRef} className={styles.main} tabIndex={-1}>
              {children}
            </main>
            {footer && (
              <footer id="ixa-footer" ref={footerRef} className={styles.footer} tabIndex={-1}>
                {footer}
              </footer>
            )}
          </div>
        </div>
      </div>
    </ShellContext.Provider>
  );
}
