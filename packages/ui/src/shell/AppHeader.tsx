import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { UILink } from '../provider/LinkContext';
import { Icon } from '../components/Icon/Icon';
import type { IconName } from '../components/Icon/Icon';
import { ModalContent, ModalHeader, ModalShell } from '../components/Modal/ModalParts';
import { Spinner } from '../components/Spinner/Spinner';
import { Tooltip } from '../components/Tooltip/Tooltip';
import { Portal } from '../utils/Portal';
import { cx } from '../utils/cx';
import { getFocusable, useDismiss, useIsoLayoutEffect } from '../utils/hooks';
import { useAppShell } from './AppShell';
import styles from './AppHeader.module.css';

/** One application in the app switch (iX AppSwitchConfiguration apps). */
export interface AppSwitchApp {
  id: string;
  name: string;
  /** A short line under the name. */
  description?: string;
  /** URL of the 48px app icon (iX `iconSrc`). */
  iconSrc?: string;
  /** An icon from the set, shown in a 48px tile when there is no `iconSrc`. */
  icon?: IconName;
  /** Where the app lives. */
  url: string;
  /**
   * Link target. As in iX, anything but `_self`, `_parent` and `_top` (including no target) opens a
   * new window and shows the external-link mark.
   */
  target?: string;
}

/** iX AppSwitchConfiguration: the applications the app switch offers. */
export interface AppSwitchConfig {
  /** The app the user is in; it is shown selected. */
  currentAppId?: string;
  /** The apps. While empty, the modal shows a loading line. */
  apps: AppSwitchApp[];
  /** iX `i18nAppSwitch`: the modal title (default "Switch to application"). */
  title?: string;
  /** iX `i18nLoadingApps` (default "Loading available applications..."). */
  loadingLabel?: string;
}

export interface AppHeaderProps {
  /** Product name (iX `name`). */
  appName: string;
  /** Short text after the name, e.g. the site (iX `name-suffix`). Hidden on small screens. */
  context?: ReactNode;
  /** A mark before the name (iX `logo` slot). No company logo ships with this framework. */
  logo?: ReactNode;
  /** Where the name links to. */
  homeHref?: string;
  /** iX `secondary` slot: content right after the name, e.g. a search field. Moves into the "more" dropdown on small screens. */
  children?: ReactNode;
  /** iX default slot: icon buttons on the right (notifications, user menu). */
  actions?: ReactNode;
  /** iX `ix-application-header-avatar` slot: the user's avatar, last on the right. */
  avatar?: ReactNode;
  /** iX `overflow` slot: content that always sits in the "more" dropdown. */
  overflow?: ReactNode;
  /** iX `app-icon`: image URL of a 32px app icon before everything else (hidden on small screens). */
  appIcon?: string;
  appIconAlt?: string;
  /** iX `app-icon-outline`. */
  appIconOutline?: boolean;
  /** Shows iX's app switch button (the "apps" icon) and runs this on click. Hidden on small screens. */
  onAppSwitch?: () => void;
  /**
   * iX app switch: shows the app switch button, which opens the iX application switch modal with
   * these apps (840px, one tile per app, the current one selected). `onAppSwitch` still runs first.
   */
  appSwitch?: AppSwitchConfig;
  appSwitchLabel?: string;
  /** Accessible name of the "more" button. */
  moreLabel?: string;
  /** iX `hide-bottom-border`. */
  hideBottomBorder?: boolean;
  /** Accessible names of the menu button on small screens. */
  openNavLabel?: string;
  closeNavLabel?: string;
}

/**
 * iX ix-application-header: a slim 48px bar. Left: app icon, app switch, logo, name and suffix
 * (the menu button replaces the first two on small screens). Right: secondary content, actions,
 * the "more" dropdown and the avatar.
 */
export function AppHeader({
  appName,
  context,
  logo,
  homeHref = '/',
  children,
  actions,
  avatar,
  overflow,
  appIcon,
  appIconAlt = '',
  appIconOutline,
  onAppSwitch,
  appSwitch,
  appSwitchLabel = 'Switch application',
  moreLabel = 'More',
  hideBottomBorder,
  openNavLabel = 'Open navigation',
  closeNavLabel = 'Close navigation',
}: AppHeaderProps) {
  const shell = useAppShell();
  const small = shell.breakpoint === 'sm';
  const showMore = !!overflow || (small && !!children);
  const navLabel = shell.navExpanded ? closeNavLabel : openNavLabel;
  const [switchOpen, setSwitchOpen] = useState(false);
  const hasAppSwitch = !!onAppSwitch || !!appSwitch;

  return (
    <header className={cx(styles.header, small && styles.small, hideBottomBorder && styles.noBorder)}>
      <div className={styles.leftSide}>
        {appIcon && !small && (
          <div className={cx(styles.appIcon, appIconOutline && styles.appIconOutline)}>
            <img src={appIcon} alt={appIconAlt} />
          </div>
        )}
        {small && (
          <Tooltip content={navLabel}>
            <button
              type="button"
              className={cx(styles.iconButton, styles.burger, shell.navExpanded && styles.burgerOpen)}
              data-ixa-nav-toggle=""
              aria-label={navLabel}
              aria-expanded={shell.navExpanded}
              aria-controls={shell.menuId}
              onClick={shell.toggleNav}
            >
              {/* iX ix-menu-expand-icon (small screens): three lines that turn into a cross. */}
              <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
                <rect className={cx(styles.line, styles.line1)} x="2" y="4" width="16" height="2" />
                <rect className={cx(styles.line, styles.line2)} x="2" y="9" width="10" height="2" />
                <rect className={cx(styles.line, styles.line3)} x="2" y="14" width="16" height="2" />
              </svg>
            </button>
          </Tooltip>
        )}
        {hasAppSwitch && !small && (
          <Tooltip content={appSwitchLabel}>
            <button
              type="button"
              className={cx(styles.iconButton, styles.appSwitch, !appIcon && styles.appSwitchFirst)}
              aria-label={appSwitchLabel}
              aria-haspopup={appSwitch ? 'dialog' : undefined}
              onClick={() => {
                onAppSwitch?.();
                if (appSwitch) setSwitchOpen(true);
              }}
            >
              <Icon name="apps" size="md" />
            </button>
          </Tooltip>
        )}
        {logo && !small && <div className={styles.logo}>{logo}</div>}
        <div className={styles.name}>
          <UILink href={homeHref} className={cx(styles.applicationName, 'typography-body-lg')}>
            {appName}
          </UILink>
          {context && !small && <span className={cx(styles.nameSuffix, 'typography-body-sm')}>{context}</span>}
        </div>
      </div>
      <div className={styles.rightSide}>
        {!small && <div className={styles.secondary}>{children}</div>}
        <div className={styles.content}>
          {actions}
          {showMore && (
            <MoreDropdown label={moreLabel}>
              {small && children && <div className={styles.moreSection}>{children}</div>}
              {overflow && <div className={styles.moreSection}>{overflow}</div>}
            </MoreDropdown>
          )}
          {avatar && <div className={styles.avatar}>{avatar}</div>}
        </div>
      </div>
      {appSwitch && (
        <ApplicationSwitchModal open={switchOpen} onClose={() => setSwitchOpen(false)} config={appSwitch} />
      )}
    </header>
  );
}

export interface ApplicationSwitchModalProps {
  open: boolean;
  onClose: () => void;
  config: AppSwitchConfig;
  /** Runs when an app is chosen, before its link opens. */
  onAppSelect?: (app: AppSwitchApp) => void;
}

/** iX isExternal: every target but the same-window keywords opens a new window. */
function isExternalTarget(target: string | undefined): boolean {
  return target !== '_self' && target !== '_parent' && target !== '_top';
}

/**
 * iX ix-application-switch-modal (iX showAppSwitch): an 840px modal titled "Switch to
 * application" with a tile per app (48px icon, h4 name, secondary description), the current app
 * selected. Closes on Escape, the close button and a backdrop click.
 */
export function ApplicationSwitchModal({ open, onClose, config, onAppSelect }: ApplicationSwitchModalProps) {
  return (
    <ModalShell open={open} onClose={onClose} size="840" closeOnBackdropClick>
      <ModalHeader icon="apps">{config.title ?? 'Switch to application'}</ModalHeader>
      <ModalContent className={styles.switchContent}>
        <div className={styles.switchApps}>
          {config.apps.length === 0 && (
            <div className={styles.switchLoading} role="status">
              <Spinner size="lg" variant="primary" className={styles.switchSpinner} />
              <span>{config.loadingLabel ?? 'Loading available applications...'}</span>
            </div>
          )}
          {config.apps.map((app) => {
            const external = isExternalTarget(app.target);
            const selected = app.id === config.currentAppId;
            return (
              <a
                key={app.id}
                href={app.url}
                target={app.target ?? '_blank'}
                rel={external ? 'noopener noreferrer' : undefined}
                aria-current={selected ? 'true' : undefined}
                className={cx(styles.appEntry, selected && styles.appEntrySelected)}
                onClick={() => {
                  onAppSelect?.(app);
                  onClose();
                }}
              >
                {app.iconSrc ? (
                  <img className={styles.appEntryIcon} src={app.iconSrc} alt="" />
                ) : (
                  <span className={cx(styles.appEntryIcon, styles.appEntryGlyph)} aria-hidden="true">
                    <Icon name={app.icon ?? 'apps'} size="xl" />
                  </span>
                )}
                <span className={styles.appEntryName}>
                  <span className={cx(styles.appEntryTitle, 'typography-h4')}>
                    {app.name}
                    {external && (
                      <Icon name="open-external" size="xs" label="Opens in a new window" className={styles.appEntryExternal} />
                    )}
                  </span>
                  {app.description && (
                    <span className={cx(styles.appEntryDescription, 'typography-body-sm')}>{app.description}</span>
                  )}
                </span>
              </a>
            );
          })}
        </div>
      </ModalContent>
    </ModalShell>
  );
}

/**
 * iX header "more" (context menu) button with its dropdown of slotted content. The panel is
 * portaled to the end of the page, so keyboard order is wired by hand, as for a disclosure: opened
 * from the keyboard it takes focus, Tab on the open button enters it, Shift+Tab from its first
 * control goes back to the button, and Tab past its last control closes it and moves on.
 */
function MoreDropdown({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [style, setStyle] = useState<CSSProperties>({ visibility: 'hidden' });
  const focusOnOpen = useRef(false);

  const panelControls = () => (panelRef.current ? getFocusable(panelRef.current) : []);

  // Focus moves in once the panel is placed and visible (a hidden element can't take focus).
  useEffect(() => {
    if (!open || style.visibility !== 'visible' || !focusOnOpen.current) return;
    focusOnOpen.current = false;
    panelControls()[0]?.focus();
  }, [open, style.visibility]);

  const onButtonKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!open || event.key !== 'Tab' || event.shiftKey) return;
    const first = panelControls()[0];
    if (first) {
      event.preventDefault();
      first.focus();
    }
  };

  const onPanelKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // A Tab handled inside (a menu in the panel moves focus itself), or bubbling in from a portaled
    // layer that isn't in the panel's DOM, is not ours.
    if (event.key !== 'Tab' || event.defaultPrevented || !panelRef.current?.contains(event.target as Node)) return;
    const controls = panelControls();
    const button = buttonRef.current;
    if (!button || controls.length === 0) return;
    if (event.shiftKey && document.activeElement === controls[0]) {
      event.preventDefault();
      button.focus();
    } else if (!event.shiftKey && document.activeElement === controls[controls.length - 1]) {
      event.preventDefault();
      setOpen(false);
      const order = getFocusable(document.body).filter((el) => !panelRef.current?.contains(el));
      (order[order.indexOf(button) + 1] ?? button).focus();
    }
  };

  useDismiss(open, [buttonRef, panelRef], (reason) => {
    setOpen(false);
    if (reason === 'escape') buttonRef.current?.focus();
  });

  useIsoLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const anchor = buttonRef.current?.getBoundingClientRect();
      const panel = panelRef.current;
      if (!anchor || !panel) return;
      const margin = 8;
      const left = Math.max(margin, Math.min(anchor.right - panel.offsetWidth, window.innerWidth - panel.offsetWidth - margin));
      setStyle({ top: Math.round(anchor.bottom + 4), left: Math.round(left), visibility: 'visible' });
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [open]);

  return (
    <>
      <Tooltip content={label}>
        <button
          ref={buttonRef}
          type="button"
          className={cx(styles.iconButton, styles.moreButton)}
          aria-label={label}
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onClick={(event) => {
            // Enter and Space fire a click with no pointer (detail 0).
            focusOnOpen.current = !open && event.detail === 0;
            setOpen(!open);
          }}
          onKeyDown={onButtonKeyDown}
        >
          <Icon name="more-menu" size="md" />
        </button>
      </Tooltip>
      {open && (
        <Portal>
          <div
            ref={panelRef}
            id={panelId}
            role="group"
            aria-label={label}
            className={styles.morePanel}
            style={style}
            onKeyDown={onPanelKeyDown}
            // Submitting a form (search) or following a link inside closes the dropdown.
            onSubmit={() => setOpen(false)}
            onClick={(event) => {
              if ((event.target as HTMLElement).closest('a[href]')) setOpen(false);
            }}
          >
            {children}
          </div>
        </Portal>
      )}
    </>
  );
}
