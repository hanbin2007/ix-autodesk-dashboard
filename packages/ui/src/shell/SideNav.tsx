import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, HTMLAttributes, KeyboardEvent, PointerEvent, ReactNode, Ref, RefObject } from 'react';
import { UILink } from '../provider/LinkContext';
import { useTheme } from '../provider/ThemeProvider';
import { Avatar } from '../components/Avatar/Avatar';
import { Badge } from '../components/Badge/Badge';
import type { StatusVariant } from '../components/Badge/Badge';
import { Button } from '../components/Button/Button';
import { Icon } from '../components/Icon/Icon';
import type { IconName } from '../components/Icon/Icon';
import { IconButton } from '../components/IconButton/IconButton';
import { TabPanel, Tabs } from '../components/Tabs/Tabs';
import { Tooltip } from '../components/Tooltip/Tooltip';
import { Portal } from '../utils/Portal';
import { cx } from '../utils/cx';
import { useIsoLayoutEffect } from '../utils/hooks';
import { readTime, usePresence } from '../utils/presence';
import { useAppShell } from './AppShell';
import { MenuFlyout } from './MenuFlyout';
import flyoutStyles from './MenuFlyout.module.css';
import styles from './SideNav.module.css';

/** iX ix-menu-item shows its tooltip after this delay on hover (keyboard focus shows it at once). */
const TOOLTIP_DELAY = 1000;
/** iX ix-menu-category keeps its dropdown this long after the pointer leaves. */
const HIDE_GRACE_MS = 250;

export interface NavItem {
  id: string;
  label: string;
  /** Top-level and bottom items without an icon show iX's default "document" icon. */
  icon?: IconName;
  /** Link target. Leave it out for a category (an item with `children`) or an action (`onSelect`). */
  href?: string;
  /** Runs when the item is chosen; without `href` the item is a button. */
  onSelect?: () => void;
  /** iX `notifications`: a count, shown as a counter badge on the item. */
  notifications?: number;
  /** A count or short status on the item (same place as `notifications`). */
  badge?: number | string;
  /** Color of the counter badge. iX uses accent. */
  badgeVariant?: StatusVariant;
  /** Nested items: turn this item into an iX menu category, an expandable group. */
  children?: NavItem[];
  /** iX `tooltip-text`: tooltip on the collapsed menu, if not the label. */
  tooltip?: string;
  disabled?: boolean;
  /** Forces the current-page look; otherwise `isActive(href)` decides. */
  active?: boolean;
}

export interface NavSection {
  id: string;
  /** Names the group for screen readers. iX menus show no group headings; use a category for a visible group. */
  label?: string;
  items: NavItem[];
}

export interface SideNavAvatarItem {
  id: string;
  label: string;
  icon?: IconName;
  href?: string;
  onSelect?: () => void;
}

/** iX ix-menu-avatar: the user at the top of the menu, with a dropdown. */
export interface SideNavAvatar {
  /** First line (iX `top`): the user's name. */
  name: string;
  /** Second line (iX `bottom`), e.g. the role. */
  extra?: string;
  image?: string;
  /** Tooltip on the collapsed menu; the name by default. */
  tooltip?: string;
  /** Entries of the avatar's dropdown (iX ix-menu-avatar-item). */
  items?: SideNavAvatarItem[];
  /** Adds iX's log out entry at the end of the dropdown. */
  onLogout?: () => void;
  logoutLabel?: string;
}

/** A tab of the settings or about panel (iX ix-menu-settings-item / ix-menu-about-item). */
export interface SideNavPanelItem {
  /** iX `label`: the tab text. */
  label: string;
  /** What the tab shows. */
  content: ReactNode;
  /** iX `tabKey`: identifies the tab in `activeTabKey` and `onTabChange` (default: its index). */
  tabKey?: string;
}

/** iX ix-menu-settings / ix-menu-about: a panel that opens over the content from a bottom item. */
export interface SideNavPanel {
  /** Panel heading and item label. Defaults: "Settings", "About & legal information". */
  label?: string;
  /** The panel's content. With `items`, it follows the tabs. */
  content?: ReactNode;
  /** iX ix-menu-settings-item / ix-menu-about-item: the panel shows these as tabs under its heading. */
  items?: SideNavPanelItem[];
  /** iX `activeTabKey`, controlled. By default the first tab is active. */
  activeTabKey?: string;
  /** iX `tabChange`. */
  onTabChange?: (tabKey: string) => void;
}

/**
 * iX ix-menu-about-news: a news popover next to the About item (accent banner with a megaphone,
 * title, text, a close button and a "Show more" button that opens the About panel).
 */
export interface SideNavAboutNews {
  /** iX `label`: the news title. */
  title: ReactNode;
  /** The news text (iX default slot). */
  content: ReactNode;
  /** iX `i18nShowMore`: the button label (default "Show more"). */
  actionLabel?: string;
  /** iX `showMore`: the button was pressed. Without `aboutTabKey`, giving this keeps the About panel closed. */
  onAction?: () => void;
  /** iX `activeAboutTabKey`: the About tab the button opens. */
  aboutTabKey?: string;
  /** iX `show`, controlled. By default the news shows until the user closes it. */
  open?: boolean;
  /** iX `closePopover`: the news was closed (close button or the action). */
  onClose?: () => void;
  /** Accessible name of the close button (default "Close news"). */
  closeLabel?: string;
}

export interface SideNavProps {
  sections: NavSection[];
  /** iX `bottom` slot: items above the settings/about area at the bottom (40px rows). */
  footerItems?: NavItem[];
  /** Whether an item's href is the current page. */
  isActive: (href: string) => boolean;
  /** Content above the items on the expanded menu (e.g. a site switcher). */
  header?: ReactNode;
  /** iX ix-menu-avatar at the top of the menu. */
  avatar?: SideNavAvatar;
  /** iX `enable-toggle-theme`: a bottom item that switches between dark and light (uses the UIProvider theme). */
  enableToggleTheme?: boolean;
  /** iX `i18n-toggle-theme`. */
  themeToggleLabel?: string;
  /** Runs instead of the built-in dark/light switch. */
  onThemeToggle?: () => void;
  /** iX ix-menu-settings: a cogwheel item at the bottom that opens this panel. */
  settings?: SideNavPanel;
  /** iX ix-menu-about: an about item at the bottom that opens this panel. */
  about?: SideNavPanel;
  /** iX ix-menu-about-news: a news popover pointing at the About item (needs `about`). */
  aboutNews?: SideNavAboutNews;
  /** iX `expand`: show the labels. Leave it out to let the menu manage itself. */
  expanded?: boolean;
  /** iX `expandChange`. */
  onExpandedChange?: (expanded: boolean) => void;
  /** iX `start-expanded`: open with labels on large screens (lg) unless the user chose otherwise. */
  startExpanded?: boolean;
  /** iX `pinned`: the menu pushes the content at every screen width and stays open on navigation. */
  pinned?: boolean;
  /** Accessible names of the expand toggle. */
  expandLabel?: string;
  collapseLabel?: string;
  /** Accessible name of the settings/about panel's close button. */
  closeLabel?: string;
  'aria-label'?: string;
}

type Place = 'top' | 'bottom' | 'nested';

interface TabProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  label: string;
  icon?: IconName;
  href?: string;
  count?: number | string;
  countVariant?: StatusVariant;
  place: Place;
  active?: boolean;
  disabled?: boolean;
  /** Tooltip text, or false for none. */
  tooltip?: string | false;
  /** Replaces the label text (categories add a chevron). */
  children?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

function countOf(item: NavItem): number | string | undefined {
  const count = item.notifications ?? item.badge;
  return count === undefined || count === 0 || count === '' ? undefined : count;
}

/** iX ix-menu-item: icon, counter badge and label in a 48px row (40px at the bottom and in groups). */
function Tab({
  label,
  icon,
  href,
  count,
  countVariant = 'accent',
  place,
  active,
  disabled,
  tooltip,
  children,
  className,
  onClick,
  ref,
  ...rest
}: TabProps) {
  const classes = cx(
    styles.tab,
    place === 'bottom' && styles.bottomTab,
    place === 'nested' && styles.nestedTab,
    active && styles.active,
    disabled && styles.disabled,
    className,
  );
  const content = (
    <>
      {icon && <Icon name={icon} size="md" className={styles.tabIcon} />}
      {count !== undefined && (
        <Badge type="counter" variant={countVariant} className={styles.notification} aria-hidden="true">
          {count}
        </Badge>
      )}
      <span className={cx(styles.tabText, 'typography-body')}>{children ?? label}</span>
    </>
  );
  const ariaLabel = count !== undefined ? `${label}, ${count}` : undefined;
  const element =
    href && !disabled ? (
      <UILink
        href={href}
        className={classes}
        aria-current={active ? 'page' : undefined}
        aria-label={ariaLabel}
        data-nav-focusable=""
        onClick={onClick}
        {...rest}
      >
        {content}
      </UILink>
    ) : (
      <button
        ref={ref}
        type="button"
        className={classes}
        aria-label={ariaLabel}
        aria-disabled={disabled || undefined}
        data-nav-focusable=""
        onClick={disabled ? undefined : onClick}
        {...rest}
      >
        {content}
      </button>
    );
  return tooltip && !disabled ? (
    <Tooltip content={tooltip} placement="right" delay={TOOLTIP_DELAY}>
      {element}
    </Tooltip>
  ) : (
    element
  );
}

interface CategoryProps {
  item: NavItem;
  /** The menu shows icons only: the group opens as a dropdown. */
  rail: boolean;
  /** The group is open inline (expanded menu). */
  open: boolean;
  onToggle: () => void;
  isItemActive: (item: NavItem) => boolean;
  onChosen: () => void;
}

/** iX ix-menu-category: inline group on the expanded menu, dropdown on the collapsed one. */
function MenuCategory({ item, rail, open, onToggle, isItemActive, onChosen }: CategoryProps) {
  const children = item.children ?? [];
  const childActive = children.some(isItemActive);
  const listId = useId();
  const flyoutId = useId();
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [flyout, setFlyout] = useState<false | 'pointer' | 'keyboard'>(false);
  const hideTimer = useRef<number | undefined>(undefined);

  // iX animateFadeIn / animateFadeOut: opening or closing the group on the expanded menu fades its
  // items in or out. Showing it because the menu expands (or on load) has no animation, and
  // collapsing the menu hides it at once, as in iX.
  const [motion, setMotion] = useState<'in' | 'out' | null>(null);
  const [previous, setPrevious] = useState({ open, rail });
  if (previous.open !== open || previous.rail !== rail) {
    setPrevious({ open, rail });
    setMotion(rail || previous.rail ? null : open ? 'in' : 'out');
  }
  useIsoLayoutEffect(() => {
    if (!motion) return;
    const ms = readTime(buttonRef.current, '--ix-menu-category-items--transition-duration');
    if (ms <= 0) {
      setMotion(null);
      return;
    }
    const timer = window.setTimeout(() => setMotion(null), ms);
    return () => window.clearTimeout(timer);
  }, [motion]);
  // iX showItems: the items, the open chevron and the group's background stay until the fade-out ends.
  const showItems = open || motion === 'out';

  useEffect(() => () => window.clearTimeout(hideTimer.current), []);
  useEffect(() => {
    if (!rail) setFlyout(false);
  }, [rail]);

  const cancelHide = () => window.clearTimeout(hideTimer.current);
  const scheduleHide = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    cancelHide();
    hideTimer.current = window.setTimeout(() => setFlyout(false), HIDE_GRACE_MS);
  };

  const label = (
    <span className={styles.category}>
      <span className={styles.categoryText}>{item.label}</span>
      <Icon
        name="chevron-down-small"
        size="md"
        className={cx(styles.categoryChevron, (rail ? !!flyout : showItems) && styles.categoryChevronOpen)}
      />
    </span>
  );

  const renderChild = (child: NavItem, inFlyout: boolean) => (
    <Tab
      key={child.id}
      label={child.label}
      icon={child.icon}
      href={child.href}
      count={countOf(child)}
      countVariant={child.badgeVariant}
      place="nested"
      active={isItemActive(child)}
      disabled={child.disabled}
      className={inFlyout ? styles.flyoutTab : undefined}
      role={inFlyout ? 'menuitem' : undefined}
      tabIndex={inFlyout ? -1 : undefined}
      onClick={() => {
        child.onSelect?.();
        setFlyout(false);
        onChosen();
      }}
    />
  );

  if (!rail) {
    return (
      <li className={cx(styles.categoryGroup, showItems && styles.categoryGroupOpen)}>
        <Tab
          ref={buttonRef}
          label={item.label}
          icon={item.icon ?? 'document'}
          count={countOf(item)}
          countVariant={item.badgeVariant}
          place="top"
          active={childActive}
          disabled={item.disabled}
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          onClick={onToggle}
        >
          {label}
        </Tab>
        {showItems && (
          <ul
            id={listId}
            className={cx(
              styles.categoryItems,
              motion === 'in' && styles.categoryItemsIn,
              motion === 'out' && styles.categoryItemsOut,
            )}
            aria-label={item.label}
            // Closing: the items fade out and can't be used meanwhile.
            inert={!open || undefined}
            style={{ '--_items': children.length } as CSSProperties}
          >
            {children.map((child) => (
              <li key={child.id}>{renderChild(child, false)}</li>
            ))}
          </ul>
        )}
      </li>
    );
  }

  return (
    <li
      onPointerEnter={(event) => {
        if (event.pointerType === 'touch' || item.disabled) return;
        cancelHide();
        setFlyout((current) => current || 'pointer');
      }}
      onPointerLeave={scheduleHide}
    >
      <Tab
        ref={buttonRef}
        label={item.label}
        icon={item.icon ?? 'document'}
        count={countOf(item)}
        countVariant={item.badgeVariant}
        place="top"
        active={childActive}
        disabled={item.disabled}
        aria-haspopup="menu"
        aria-expanded={!!flyout}
        aria-controls={flyout ? flyoutId : undefined}
        onClick={() => setFlyout((current) => current || 'pointer')}
        onKeyDown={(event: KeyboardEvent<HTMLElement>) => {
          if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowRight') {
            event.preventDefault();
            setFlyout('keyboard');
          }
        }}
      >
        {label}
      </Tab>
      <MenuFlyout
        open={!!flyout}
        anchorRef={buttonRef}
        offset={3}
        id={flyoutId}
        label={item.label}
        heading={item.label}
        focusFirst={flyout === 'keyboard'}
        className={flyoutStyles.category}
        onClose={() => setFlyout(false)}
        onPointerEnter={cancelHide}
        onPointerLeave={scheduleHide}
      >
        {children.map((child) => renderChild(child, true))}
      </MenuFlyout>
    </li>
  );
}

interface MenuAvatarProps {
  avatar: SideNavAvatar;
  rail: boolean;
  onChosen: () => void;
}

/** iX ix-menu-avatar: a pill button with the picture and two lines, opening a dropdown on the right. */
function MenuAvatar({ avatar, rail, onChosen }: MenuAvatarProps) {
  const [open, setOpen] = useState<false | 'pointer' | 'keyboard'>(false);
  const ref = useRef<HTMLButtonElement | null>(null);
  const menuId = useId();
  const items = avatar.items ?? [];
  const hasMenu = items.length > 0 || !!avatar.onLogout;

  const choose = (action?: () => void) => {
    setOpen(false);
    ref.current?.focus();
    action?.();
    onChosen();
  };

  const button = (
    <button
      ref={ref}
      type="button"
      className={cx(styles.avatarButton, open && styles.avatarButtonOpen)}
      data-nav-focusable=""
      aria-haspopup={hasMenu ? 'menu' : undefined}
      aria-expanded={hasMenu ? !!open : undefined}
      aria-controls={open ? menuId : undefined}
      onClick={() => hasMenu && setOpen((current) => (current ? false : 'pointer'))}
      onKeyDown={(event) => {
        if (hasMenu && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          setOpen((current) => (current ? false : 'keyboard'));
        }
      }}
    >
      <Avatar name={avatar.name} image={avatar.image} size="sm" aria-hidden="true" role={undefined} />
      <span className={styles.avatarName}>
        <span className={cx(styles.avatarLine, 'typography-body')}>{avatar.name}</span>
        {avatar.extra && <span className={cx(styles.avatarLine, 'typography-body')}>{avatar.extra}</span>}
      </span>
    </button>
  );

  return (
    <div className={styles.menuAvatar}>
      <div className={styles.avatarHost}>
        {rail ? (
          <Tooltip content={avatar.tooltip ?? avatar.name} placement="right" disabled={!!open}>
            {button}
          </Tooltip>
        ) : (
          button
        )}
      </div>
      {hasMenu && (
        <MenuFlyout
          open={!!open}
          anchorRef={ref}
          offset={16}
          id={menuId}
          label={avatar.name}
          focusFirst={open === 'keyboard'}
          onClose={() => setOpen(false)}
        >
          {items.map((entry) => {
            const content = (
              <>
                {entry.icon && <Icon name={entry.icon} size="md" className={flyoutStyles.itemIcon} />}
                <span className={flyoutStyles.itemText}>{entry.label}</span>
              </>
            );
            return entry.href ? (
              <UILink
                key={entry.id}
                href={entry.href}
                role="menuitem"
                tabIndex={-1}
                className={flyoutStyles.item}
                onClick={() => {
                  setOpen(false);
                  entry.onSelect?.();
                  onChosen();
                }}
              >
                {content}
              </UILink>
            ) : (
              <button
                key={entry.id}
                type="button"
                role="menuitem"
                tabIndex={-1}
                className={flyoutStyles.item}
                onClick={() => choose(entry.onSelect)}
              >
                {content}
              </button>
            );
          })}
          {avatar.onLogout && (
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              className={flyoutStyles.item}
              onClick={() => choose(avatar.onLogout)}
            >
              <Icon name="log-out" size="md" className={flyoutStyles.itemIcon} />
              <span className={flyoutStyles.itemText}>{avatar.logoutLabel ?? 'Log out'}</span>
            </button>
          )}
        </MenuFlyout>
      )}
    </div>
  );
}

interface ThemeToggleTabProps {
  label: string;
  rail: boolean;
  onToggle?: () => void;
}

/** iX's toggle-theme utility item. Pressed means the dark scheme is on (iX aria-checked). */
function ThemeToggleTab({ label, rail, onToggle }: ThemeToggleTabProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === 'dark';
  return (
    <Tab
      label={label}
      icon="light-dark"
      place="bottom"
      aria-pressed={dark}
      tooltip={rail && label}
      onClick={() => (onToggle ? onToggle() : setTheme(dark ? 'light' : 'dark'))}
    />
  );
}

/** The key of a panel tab: its tabKey, or its index. */
const tabKeyOf = (item: SideNavPanelItem, index: number) => item.tabKey ?? String(index);

interface MenuPanelProps {
  id: string;
  /** The overlay element (SideNav times its fade-out from it). */
  sectionRef: RefObject<HTMLElement | null>;
  /** Closed and fading out: still shown, no longer usable. */
  exiting: boolean;
  label: string;
  closeLabel: string;
  onClose: () => void;
  /** iX menu-settings-item / menu-about-item tabs. */
  items?: SideNavPanelItem[];
  activeTabKey?: string;
  onTabChange: (tabKey: string) => void;
  children: ReactNode;
}

/** iX menu overlay with ix-menu-settings / ix-menu-about: heading, close button, tabs, content. */
function MenuPanel({
  id,
  sectionRef,
  exiting,
  label,
  closeLabel,
  onClose,
  items = [],
  activeTabKey,
  onTabChange,
  children,
}: MenuPanelProps) {
  const titleId = useId();
  const tabsId = useId();
  const keys = items.map(tabKeyOf);
  const active = activeTabKey !== undefined && keys.includes(activeTabKey) ? activeTabKey : keys[0];
  useEffect(() => {
    if (!exiting) sectionRef.current?.focus({ preventScroll: true });
  }, [id, exiting, sectionRef]);
  return (
    <section
      ref={sectionRef}
      id={id}
      role="dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      className={cx(styles.overlay, exiting && styles.overlayExiting)}
      inert={exiting || undefined}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }
      }}
    >
      <div className={styles.panel}>
        <div className={styles.panelHeader}>
          <h2 id={titleId} className={styles.panelTitle}>
            {label}
          </h2>
          <Tooltip content={closeLabel}>
            <button type="button" className={styles.panelClose} aria-label={closeLabel} onClick={onClose}>
              <Icon name="close" size="md" />
            </button>
          </Tooltip>
        </div>
        <div className={styles.panelBody}>
          {items.length > 0 && (
            <>
              <Tabs
                id={tabsId}
                aria-label={label}
                items={items.map((item, index) => ({ value: tabKeyOf(item, index), label: item.label }))}
                value={active}
                onChange={onTabChange}
                className={styles.panelTabs}
              />
              {items.map((item, index) => (
                <TabPanel
                  key={tabKeyOf(item, index)}
                  tabsId={tabsId}
                  value={tabKeyOf(item, index)}
                  active={tabKeyOf(item, index) === active}
                  className={styles.panelTabPanel}
                >
                  {item.content}
                </TabPanel>
              ))}
            </>
          )}
          {children}
        </div>
      </div>
    </section>
  );
}

/**
 * The iX application menu (ix-menu): a vertical rail of icons that expands to show labels.
 * Expand toggle at the top, optional avatar, items with counter badges, categories (groups),
 * bottom items and the settings / theme / about area. Its layout follows the AppShell
 * breakpoint: pinned on lg, floating over the content on md, behind the header button on sm.
 */
export function SideNav({
  sections,
  footerItems = [],
  isActive,
  header,
  avatar,
  enableToggleTheme,
  themeToggleLabel = 'Toggle theme',
  onThemeToggle,
  settings,
  about,
  aboutNews,
  expanded,
  onExpandedChange,
  startExpanded,
  pinned,
  expandLabel = 'Expand navigation',
  collapseLabel = 'Collapse navigation',
  closeLabel = 'Close',
  ...rest
}: SideNavProps) {
  const shell = useAppShell();
  const { breakpoint, navExpanded, menuId, navRef, registerMenu, setNavExpanded, toggleNav } = shell;
  const isPinned = shell.pinned;
  const rail = !navExpanded;
  const hidden = breakpoint === 'sm' && !navExpanded;
  const panelId = useId();

  useIsoLayoutEffect(() => {
    registerMenu({ pinned, startExpanded, onExpandedChange });
  }, [registerMenu, pinned, startExpanded, onExpandedChange]);

  useEffect(() => {
    if (expanded !== undefined) setNavExpanded(expanded);
  }, [expanded, setNavExpanded]);

  // Settings / about overlay.
  const [panel, setPanel] = useState<'settings' | 'about' | null>(null);
  // iX animateOverlayFadeIn / FadeOut: the overlay stays for --theme-medium-time while it fades
  // out, showing the panel it had. Switching between the two panels swaps them without a fade.
  const panelRef = useRef<HTMLElement | null>(null);
  const panelPresence = usePresence(panel !== null, panelRef, '--theme-medium-time');
  const [shownPanel, setShownPanel] = useState(panel);
  if (panel !== null && panel !== shownPanel) setShownPanel(panel);
  const settingsRef = useRef<HTMLButtonElement | null>(null);
  const aboutRef = useRef<HTMLButtonElement | null>(null);
  const togglePanel = (which: 'settings' | 'about') => {
    if (panel === which) {
      setPanel(null);
      return;
    }
    setPanel(which);
    // iX collapses a menu that is not pinned when the overlay opens.
    if (!isPinned) setNavExpanded(false);
  };
  // While the overlay is open, the content it covers is inert (AppShell).
  const { setContentCovered } = shell;
  useEffect(() => {
    setContentCovered(panel !== null);
    return () => setContentCovered(false);
  }, [panel, setContentCovered]);

  const closePanel = () => {
    const trigger = panel === 'settings' ? settingsRef.current : aboutRef.current;
    setPanel(null);
    trigger?.focus();
    // On sm the menu closed when the panel opened, so its item is hidden and can't take focus:
    // give focus to the header's menu button instead, so it doesn't fall back to the page.
    if (!trigger || document.activeElement !== trigger) {
      Array.from(document.querySelectorAll<HTMLElement>('[data-ixa-nav-toggle]'))
        .find((button) => button.getAttribute('aria-controls') === menuId)
        ?.focus();
    }
  };

  // The active tab of each panel (iX activeTabKey), when the app doesn't control it.
  const [panelTabs, setPanelTabs] = useState<{ settings?: string; about?: string }>({});
  const changeTab = (which: 'settings' | 'about', tabKey: string) => {
    setPanelTabs((prev) => ({ ...prev, [which]: tabKey }));
    (which === 'settings' ? settings : about)?.onTabChange?.(tabKey);
  };

  // iX ix-menu-about-news: shown until closed, unless the app controls it.
  const [newsDismissed, setNewsDismissed] = useState(false);
  const newsOpen = !!aboutNews && !!about && (aboutNews.open ?? !newsDismissed);
  const closeNews = () => {
    setNewsDismissed(true);
    aboutNews?.onClose?.();
  };
  const newsAction = () => {
    if (!aboutNews) return;
    closeNews();
    aboutNews.onAction?.();
    if (aboutNews.aboutTabKey !== undefined || !aboutNews.onAction) {
      if (aboutNews.aboutTabKey !== undefined) changeTab('about', aboutNews.aboutTabKey);
      setPanel('about');
      if (!isPinned) setNavExpanded(false);
    }
  };

  // Choosing an item closes the overlay and a menu that is not pinned (iX onMenuItemsClick).
  const onChosen = useCallback(() => {
    setPanel(null);
    if (!isPinned) setNavExpanded(false);
  }, [isPinned, setNavExpanded]);

  const isItemActive = useCallback(
    (item: NavItem): boolean => item.active ?? (item.href ? isActive(item.href) : false),
    [isActive],
  );

  // Category groups open inline on the expanded menu; one with the current page opens by itself.
  const [categoryOverrides, setCategoryOverrides] = useState<Record<string, boolean>>({});
  useEffect(() => {
    if (!navExpanded) setCategoryOverrides({});
  }, [navExpanded]);
  const categoryOpen = (item: NavItem) => categoryOverrides[item.id] ?? (item.children ?? []).some(isItemActive);

  // iX scroll shadows above and below the item list.
  const tabsRef = useRef<HTMLDivElement | null>(null);
  const [shadow, setShadow] = useState({ top: false, bottom: false });
  const updateShadows = useCallback(() => {
    const el = tabsRef.current;
    if (!el) return;
    const top = el.scrollTop > 0;
    const bottom = Math.round(el.scrollTop + el.clientHeight) < el.scrollHeight;
    setShadow((prev) => (prev.top === top && prev.bottom === bottom ? prev : { top, bottom }));
  }, []);
  useEffect(() => {
    updateShadows();
    const el = tabsRef.current;
    if (!el) return;
    const observer = new ResizeObserver(updateShadows);
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateShadows, sections, navExpanded]);

  // Up, Down, Home and End move between the menu's items (iX keyboard navigation).
  const onNavKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const nav = event.currentTarget;
    const target = event.target as HTMLElement;
    if (!nav.contains(target) || !target.matches('[data-nav-focusable]')) return;
    const list = Array.from(nav.querySelectorAll<HTMLElement>('[data-nav-focusable]')).filter(
      (el) => el.getAttribute('aria-disabled') !== 'true',
    );
    if (list.length === 0) return;
    const index = list.indexOf(target);
    event.preventDefault();
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? list.length - 1
          : (index + (event.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length;
    list[next]?.focus();
  };

  const renderItem = (item: NavItem, place: 'top' | 'bottom') => {
    if (place === 'top' && item.children && item.children.length > 0) {
      return (
        <MenuCategory
          key={item.id}
          item={item}
          rail={rail}
          open={categoryOpen(item)}
          onToggle={() => setCategoryOverrides((prev) => ({ ...prev, [item.id]: !categoryOpen(item) }))}
          isItemActive={isItemActive}
          onChosen={onChosen}
        />
      );
    }
    return (
      <li key={item.id}>
        <Tab
          label={item.label}
          icon={item.icon ?? 'document'}
          href={item.href}
          count={countOf(item)}
          countVariant={item.badgeVariant}
          place={place}
          active={isItemActive(item)}
          disabled={item.disabled}
          tooltip={rail && (item.tooltip ?? item.label)}
          onClick={() => {
            item.onSelect?.();
            onChosen();
          }}
        />
      </li>
    );
  };

  const settingsLabel = settings?.label ?? 'Settings';
  const aboutLabel = about?.label ?? 'About & legal information';
  const hasUtility = !!settings || !!enableToggleTheme || !!about;
  const openPanel = shownPanel === 'settings' ? settings : shownPanel === 'about' ? about : undefined;
  const openPanelTab = shownPanel ? (openPanel?.activeTabKey ?? panelTabs[shownPanel]) : undefined;

  return (
    <div className={styles.root}>
      <nav
        ref={navRef}
        id={menuId}
        aria-label={rest['aria-label'] ?? 'Main'}
        className={cx(styles.menu, styles[breakpoint], navExpanded && styles.expanded)}
        inert={hidden || undefined}
        onKeyDown={onNavKeyDown}
      >
        <div className={styles.menuButtons}>
          {breakpoint !== 'sm' && (
            <Tooltip content={navExpanded ? collapseLabel : expandLabel} placement="right">
              <button
                type="button"
                className={styles.expandButton}
                data-ixa-nav-toggle=""
                aria-label={navExpanded ? collapseLabel : expandLabel}
                aria-expanded={navExpanded}
                onClick={toggleNav}
              >
                <Icon name={navExpanded ? 'double-chevron-left' : 'double-chevron-right'} size="md" />
              </button>
            </Tooltip>
          )}
        </div>
        <div className={styles.navigation}>
          <div className={styles.tabsContainer}>
            <div className={cx(styles.tabsShadow, styles.tabsShadowTop, shadow.top && styles.tabsShadowShow)} />
            <div ref={tabsRef} className={styles.tabs} onScroll={updateShadows}>
              {avatar && <MenuAvatar avatar={avatar} rail={rail} onChosen={onChosen} />}
              {header && navExpanded && <div className={styles.header}>{header}</div>}
              {sections.map((section) => (
                <ul key={section.id} className={styles.list} aria-label={section.label}>
                  {section.items.map((item) => renderItem(item, 'top'))}
                </ul>
              ))}
            </div>
            <div className={cx(styles.tabsShadow, styles.tabsShadowBottom, shadow.bottom && styles.tabsShadowShow)} />
          </div>
          {footerItems.length > 0 && (
            <ul className={styles.list}>{footerItems.map((item) => renderItem(item, 'bottom'))}</ul>
          )}
          {hasUtility && (
            <ul className={styles.list}>
              {settings && (
                <li>
                  <Tab
                    ref={settingsRef}
                    label={settingsLabel}
                    icon="cogwheel"
                    place="bottom"
                    active={panel === 'settings'}
                    tooltip={rail && settingsLabel}
                    aria-haspopup="dialog"
                    aria-expanded={panel === 'settings'}
                    aria-controls={panel === 'settings' ? panelId : undefined}
                    onClick={() => togglePanel('settings')}
                  />
                </li>
              )}
              {enableToggleTheme && (
                <li>
                  <ThemeToggleTab label={themeToggleLabel} rail={rail} onToggle={onThemeToggle} />
                </li>
              )}
              {about && (
                <li>
                  <Tab
                    ref={aboutRef}
                    label={aboutLabel}
                    icon="about"
                    place="bottom"
                    active={panel === 'about'}
                    tooltip={rail && aboutLabel}
                    aria-haspopup="dialog"
                    aria-expanded={panel === 'about'}
                    aria-controls={panel === 'about' ? panelId : undefined}
                    onClick={() => togglePanel('about')}
                  />
                </li>
              )}
            </ul>
          )}
        </div>
      </nav>
      {panelPresence.mounted && openPanel && (
        <MenuPanel
          id={panelId}
          sectionRef={panelRef}
          exiting={panelPresence.state === 'exiting'}
          label={shownPanel === 'settings' ? settingsLabel : aboutLabel}
          closeLabel={closeLabel}
          onClose={closePanel}
          items={openPanel.items}
          activeTabKey={openPanelTab}
          onTabChange={(tabKey) => panel && changeTab(panel, tabKey)}
        >
          {openPanel.content}
        </MenuPanel>
      )}
      {aboutNews && newsOpen && !panel && (
        <AboutNews
          news={aboutNews}
          anchorRef={aboutRef}
          expanded={navExpanded}
          onClose={closeNews}
          onAction={newsAction}
        />
      )}
    </div>
  );
}

interface AboutNewsProps {
  news: SideNavAboutNews;
  /** The About item: the popover's arrow points at its middle. */
  anchorRef: RefObject<HTMLButtonElement | null>;
  /** The menu shows its labels (iX moves the popover past the wider menu). */
  expanded: boolean;
  onClose: () => void;
  onAction: () => void;
}

/** iX: the arrow is 12px tall and sits 6px above the popover's bottom padding. */
const NEWS_ARROW_HEIGHT = 12;
const NEWS_ARROW_OFFSET = 6;

/**
 * iX ix-menu-about-news: a fixed popover right of the menu whose arrow points at the About item
 * (on small screens it sits at the bottom center). Not modal: it doesn't take focus.
 */
function AboutNews({ news, anchorRef, expanded, onClose, onAction }: AboutNewsProps) {
  const titleId = useId();
  const [bottom, setBottom] = useState<number | null>(null);

  // iX getAboutPopoverVerticalPosition: the arrow's middle on the About item's middle.
  useIsoLayoutEffect(() => {
    const update = () => {
      const rect = anchorRef.current?.getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0)) {
        setBottom(null);
        return;
      }
      const next = Math.round(
        window.innerHeight - (rect.bottom - rect.height / 2 + NEWS_ARROW_HEIGHT / 2 + NEWS_ARROW_OFFSET),
      );
      setBottom((prev) => (prev === next ? prev : next));
    };
    update();
    window.addEventListener('resize', update);
    const observer = new ResizeObserver(update);
    if (anchorRef.current) observer.observe(anchorRef.current);
    return () => {
      window.removeEventListener('resize', update);
      observer.disconnect();
    };
  }, [anchorRef, expanded]);

  const showAction = news.actionLabel !== undefined || news.onAction !== undefined || news.aboutTabKey !== undefined;
  return (
    <Portal>
      <aside
        aria-labelledby={titleId}
        className={cx(styles.aboutNews, expanded && styles.aboutNewsExpanded)}
        style={bottom === null ? undefined : ({ bottom: `${bottom}px` } as CSSProperties)}
      >
        <div className={styles.newsBanner} aria-hidden="true">
          <Icon name="shout" size="xl" className={styles.newsBannerIcon} />
          <svg viewBox="0 0 48 56" xmlns="http://www.w3.org/2000/svg" className={styles.newsBannerShape}>
            <polygon points="0 0 48 0 48 56 24 48 0 56" />
          </svg>
        </div>
        <div className={styles.newsHeader}>
          <h2 id={titleId} className={cx(styles.newsTitle, 'typography-h5')}>
            {news.title}
          </h2>
        </div>
        <IconButton
          icon="close"
          label={news.closeLabel ?? 'Close news'}
          variant="tertiary"
          iconColor="--si-sys-color-text-secondary"
          noTooltip
          className={styles.newsClose}
          onClick={onClose}
        />
        <div className={styles.newsBody}>{news.content}</div>
        {showAction && (
          <div className={styles.newsFooter}>
            <Button variant="primary" onClick={onAction}>
              {news.actionLabel ?? 'Show more'}
            </Button>
          </div>
        )}
        <div className={styles.newsArrow} aria-hidden="true" />
      </aside>
    </Portal>
  );
}
