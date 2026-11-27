import { Fragment, useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent, ReactNode, Ref } from 'react';
import { UILink } from '../../provider/LinkContext';
import { Portal } from '../../utils/Portal';
import { cx } from '../../utils/cx';
import { getFocusable, useDismiss } from '../../utils/hooks';
import { useFloatingPosition } from '../../utils/position';
import type { Placement } from '../../utils/position';
import { Button } from '../Button/Button';
import type { ButtonProps, ButtonVariant } from '../Button/Button';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import { IconButton } from '../IconButton/IconButton';
import styles from './Menu.module.css';

export interface MenuAction {
  type?: 'item';
  id: string;
  label: string;
  icon?: IconName;
  description?: string;
  /** A second line or a shortcut on the right. */
  hint?: string;
  onSelect?: () => void;
  /** Navigates instead of running an action. */
  href?: string;
  disabled?: boolean;
  /** Destructive action, shown in the danger text color. */
  danger?: boolean;
  /** Shows a check mark (for choices inside a menu). */
  checked?: boolean;
  /** How a checkable item is announced: an on/off checkbox (default) or one choice of a group (radio). */
  selection?: 'checkbox' | 'radio';
}
export interface MenuDivider {
  type: 'divider';
  id: string;
}
export interface MenuHeader {
  type: 'header';
  id: string;
  label: string;
}
export type MenuEntry = MenuAction | MenuDivider | MenuHeader;

/** An icon button in the row of quick actions at the top of a menu (iX ix-dropdown-quick-actions). */
export interface MenuQuickAction {
  id: string;
  /** Accessible name and tooltip. */
  label: string;
  icon: IconName;
  onSelect?: () => void;
  disabled?: boolean;
}

export interface MenuTriggerProps {
  ref: Ref<HTMLButtonElement>;
  'aria-haspopup': 'menu';
  'aria-expanded': boolean;
  'aria-controls'?: string;
  onClick: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

export interface MenuProps {
  /** Renders the button that opens the menu; spread the given props onto it. */
  trigger: (props: MenuTriggerProps) => ReactNode;
  items: MenuEntry[];
  placement?: Placement;
  /** Accessible name of the menu (defaults to the trigger's). */
  'aria-label'?: string;
  /** Extra content above the items (e.g. a user card). */
  header?: ReactNode;
  /**
   * iX ix-dropdown-quick-actions: a centered row of icon buttons above the items, for the most
   * frequent actions. Arrow keys reach them like items; Left and Right move along the row.
   */
  quickActions?: MenuQuickAction[];
  /** Accessible name of the quick actions row (default "Quick actions"). */
  quickActionsLabel?: string;
  /** Minimum width in px, capped to the viewport. */
  minWidth?: number;
  /** Drop the check-mark column iX keeps at the start of every item (for menus without choices). */
  suppressChecked?: boolean;
  /** Called when the menu opens or closes. */
  onOpenChange?: (open: boolean) => void;
}

const isAction = (entry: MenuEntry): entry is MenuAction => entry.type === undefined || entry.type === 'item';

/**
 * Every item role: plain actions, checkboxes and radios. Disabled items stay reachable with the
 * arrow keys (WAI-ARIA menu pattern), so people can find out an action exists; they don't run.
 */
const ITEM_SELECTOR = ['menuitem', 'menuitemcheckbox', 'menuitemradio'].map((role) => `[role="${role}"]`).join(', ');

/** The items under each header form a labelled group; items before the first header stand alone. */
interface MenuSection {
  header?: MenuHeader;
  entries: MenuEntry[];
}

function sectionsOf(items: MenuEntry[]): MenuSection[] {
  const sections: MenuSection[] = [];
  let current: MenuSection = { entries: [] };
  for (const entry of items) {
    if (entry.type === 'header') {
      if (current.header || current.entries.length) sections.push(current);
      current = { header: entry, entries: [] };
    } else {
      current.entries.push(entry);
    }
  }
  if (current.header || current.entries.length) sections.push(current);
  return sections;
}

function itemRole(entry: MenuAction): 'menuitem' | 'menuitemcheckbox' | 'menuitemradio' {
  if (entry.checked === undefined) return 'menuitem';
  return entry.selection === 'radio' ? 'menuitemradio' : 'menuitemcheckbox';
}

/** A dropdown list of actions (iX ix-dropdown). Arrow keys move, Enter runs, Escape closes and returns focus. */
export function Menu({
  trigger,
  items,
  placement = 'bottom-start',
  header,
  quickActions,
  quickActionsLabel = 'Quick actions',
  minWidth = 180,
  suppressChecked = false,
  onOpenChange,
  ...rest
}: MenuProps) {
  const menuId = useId();
  const [open, setOpenState] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const focusOnOpen = useRef<'first' | 'last' | null>(null);
  // iX dropdowns sit right against their trigger (no offset).
  const { style, positioned, anchorHidden } = useFloatingPosition(open, triggerRef, menuRef, placement, { minWidth, offset: 0 });

  const setOpen = (next: boolean) => {
    setOpenState(next);
    if (next !== open) onOpenChange?.(next);
  };
  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  };
  useDismiss(open, [triggerRef, menuRef], (reason) => close(reason === 'escape'));
  // The trigger scrolled out of view: a menu left floating on its own would point at nothing.
  // Focus that was in the menu goes back to the trigger (without scrolling to it), not to the page.
  useEffect(() => {
    if (!open || !anchorHidden) return;
    const hadFocus = !!menuRef.current?.contains(document.activeElement);
    close(false);
    if (hadFocus) triggerRef.current?.focus({ preventScroll: true });
  }, [open, anchorHidden]);

  const itemElements = () => Array.from(menuRef.current?.querySelectorAll<HTMLElement>(ITEM_SELECTOR) ?? []);

  // Move focus in only once the menu is placed and visible: a hidden element can't take focus.
  useEffect(() => {
    if (!open || !positioned || !focusOnOpen.current) return;
    const which = focusOnOpen.current;
    focusOnOpen.current = null;
    const elements = itemElements();
    // Start on the first item; the quick actions row sits above it (ArrowUp reaches it).
    const firstItem = elements.find((el) => !el.closest('[data-ixa-quick-actions]')) ?? elements[0];
    const target = (which === 'last' ? elements[elements.length - 1] : firstItem) ?? menuRef.current;
    target?.focus({ preventScroll: true });
  }, [open, positioned]);

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      focusOnOpen.current = event.key === 'ArrowDown' ? 'first' : 'last';
      setOpen(true);
    }
  };

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const elements = itemElements();
    const index = elements.indexOf(document.activeElement as HTMLElement);
    const go = (i: number) => elements[(i + elements.length) % elements.length]?.focus();
    // Left and Right move along the quick actions row.
    if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && document.activeElement instanceof HTMLElement) {
      const row = document.activeElement.closest('[data-ixa-quick-actions]');
      if (row) {
        event.preventDefault();
        const buttons = Array.from(row.querySelectorAll<HTMLElement>(ITEM_SELECTOR));
        const at = buttons.indexOf(document.activeElement);
        const step = event.key === 'ArrowRight' ? 1 : -1;
        buttons[(at + step + buttons.length) % buttons.length]?.focus();
        return;
      }
    }
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        go(index + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        go(index < 0 ? elements.length - 1 : index - 1);
        break;
      case 'Home':
        event.preventDefault();
        go(0);
        break;
      case 'End':
        event.preventDefault();
        go(elements.length - 1);
        break;
      case ' ':
        // Links don't react to Space on their own; menu items should.
        if (document.activeElement instanceof HTMLAnchorElement) {
          event.preventDefault();
          document.activeElement.click();
        }
        break;
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        close(true);
        break;
      case 'Tab': {
        // WAI-ARIA menu button: Tab closes the menu and moves on as if focus were on the trigger.
        // The menu is portaled to the end of the page, so the browser's own Tab would leave the page.
        event.preventDefault();
        const triggerElement = triggerRef.current;
        close(false);
        if (!triggerElement) break;
        const order = getFocusable(document.body).filter((el) => !menuRef.current?.contains(el));
        const at = order.indexOf(triggerElement);
        const next = at === -1 ? triggerElement : (order[at + (event.shiftKey ? -1 : 1)] ?? triggerElement);
        next.focus();
        break;
      }
    }
  };

  const run = (item: MenuAction | MenuQuickAction) => {
    if (item.disabled) return;
    close(true);
    item.onSelect?.();
  };

  return (
    <>
      {trigger({
        ref: triggerRef,
        'aria-haspopup': 'menu',
        'aria-expanded': open,
        'aria-controls': open ? menuId : undefined,
        onClick: () => {
          focusOnOpen.current = open ? null : 'first';
          setOpen(!open);
        },
        onKeyDown: onTriggerKeyDown,
      })}
      {open && (
        <Portal>
          <div
            ref={menuRef}
            id={menuId}
            role="menu"
            tabIndex={-1}
            aria-label={rest['aria-label']}
            className={styles.menu}
            style={style}
            onKeyDown={onMenuKeyDown}
          >
            {header && <div className={styles.header}>{header}</div>}
            {quickActions && quickActions.length > 0 && (
              <div role="group" aria-label={quickActionsLabel} className={styles.quickActions} data-ixa-quick-actions="">
                {quickActions.map((action) => (
                  <IconButton
                    key={action.id}
                    icon={action.icon}
                    label={action.label}
                    variant="subtle-tertiary"
                    role="menuitem"
                    tabIndex={-1}
                    aria-disabled={action.disabled || undefined}
                    className={cx(styles.quickAction, action.disabled && styles.quickActionDisabled)}
                    onClick={() => run(action)}
                  />
                ))}
              </div>
            )}
            {sectionsOf(items).map((section, index) =>
              section.header ? (
                <div
                  key={section.header.id}
                  role="group"
                  aria-labelledby={`${menuId}-${section.header.id}`}
                  className={styles.group}
                >
                  <div id={`${menuId}-${section.header.id}`} role="presentation" className={styles.groupHeader}>
                    {section.header.label}
                  </div>
                  {section.entries.map(renderEntry)}
                </div>
              ) : (
                <Fragment key={`section-${index}`}>{section.entries.map(renderEntry)}</Fragment>
              ),
            )}
          </div>
        </Portal>
      )}
    </>
  );

  function renderEntry(entry: MenuEntry) {
    if (entry.type === 'divider') return <div key={entry.id} role="separator" className={styles.divider} />;
    if (!isAction(entry)) return null;
    const content = (
      <>
        {!suppressChecked && (
          <span className={styles.check} aria-hidden="true">
            {entry.checked && <Icon name="single-check" size="sm" />}
          </span>
        )}
        {entry.icon && <Icon name={entry.icon} size="md" className={styles.icon} />}
        <span className={styles.text}>
          <span className={styles.label}>{entry.label}</span>
          {entry.description && <span className={styles.description}>{entry.description}</span>}
        </span>
        {entry.hint && <span className={styles.end}>{entry.hint}</span>}
      </>
    );
    const className = cx(
      styles.item,
      suppressChecked && styles.noCheck,
      entry.description && styles.twoLines,
      entry.danger && styles.danger,
      entry.disabled && styles.disabled,
    );
    return entry.href && !entry.disabled ? (
      <UILink key={entry.id} href={entry.href} role="menuitem" tabIndex={-1} className={className} onClick={() => close(false)}>
        {content}
      </UILink>
    ) : (
      <button
        key={entry.id}
        type="button"
        role={itemRole(entry)}
        aria-checked={entry.checked}
        aria-disabled={entry.disabled || undefined}
        tabIndex={-1}
        className={className}
        onClick={() => run(entry)}
      >
        {content}
      </button>
    );
  }
}

export interface DropdownButtonProps extends Omit<ButtonProps, 'onClick' | 'iconRight' | 'ref' | 'alignment' | 'href'> {
  items: MenuEntry[];
  /** iX ix-dropdown-quick-actions: icon buttons above the items. */
  quickActions?: MenuQuickAction[];
  placement?: Placement;
  /** Minimum menu width in px. */
  minWidth?: number;
  suppressChecked?: boolean;
}

/**
 * A button that opens a menu of related actions (iX ix-dropdown-button): label at the start and a
 * chevron that turns up while open. Without a label it is an icon button with a corner indicator;
 * give it an aria-label then. Use instead of many standalone buttons.
 */
export function DropdownButton({
  items,
  quickActions,
  placement = 'bottom-start',
  minWidth,
  suppressChecked,
  children,
  // iX ix-dropdown-button defaults to primary.
  variant = 'primary',
  icon,
  fullWidth,
  ...rest
}: DropdownButtonProps) {
  const iconOnly = (children == null || children === false || children === '') && icon !== undefined;
  return (
    <Menu
      items={items}
      quickActions={quickActions}
      placement={placement}
      minWidth={minWidth}
      suppressChecked={suppressChecked}
      aria-label={rest['aria-label']}
      trigger={(props) =>
        iconOnly ? (
          <IconButton
            {...rest}
            icon={icon}
            label={rest['aria-label'] ?? 'More actions'}
            variant={variant}
            dropdownIndicator
            {...props}
          />
        ) : (
          <Button
            {...rest}
            fullWidth={fullWidth}
            variant={variant}
            icon={icon}
            alignment="start"
            iconRight={props['aria-expanded'] ? 'chevron-up-small' : 'chevron-down-small'}
            {...props}
          >
            {children}
          </Button>
        )
      }
    />
  );
}

export interface SplitButtonProps {
  /** The main action's label. Leave it out for an icon-only main button (then set aria-label). */
  children?: ReactNode;
  /** Icon of the main action. */
  icon?: IconName;
  /** iX default: primary. */
  variant?: ButtonVariant;
  /** Runs the main action. */
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  /** The other actions, in the menu. */
  items: MenuEntry[];
  /** Icon of the menu part (iX default: context-menu). */
  splitIcon?: IconName;
  /** Accessible name of the menu part. */
  splitLabel?: string;
  /** Accessible name of the main button (needed when it has no label). */
  'aria-label'?: string;
  disabled?: boolean;
  placement?: Placement;
  minWidth?: number;
  className?: string;
}

/** A main action with a menu of related actions next to it (iX ix-split-button). */
export function SplitButton({
  children,
  icon,
  variant = 'primary',
  onClick,
  items,
  splitIcon = 'context-menu',
  splitLabel = 'More options',
  'aria-label': ariaLabel,
  disabled,
  placement = 'bottom-start',
  minWidth,
  className,
}: SplitButtonProps) {
  // iX: outlined (secondary) parts share their borders; filled parts get a thin gap.
  const outlined = variant.includes('secondary');
  return (
    <span className={cx(styles.splitButton, className)}>
      <Button
        variant={variant}
        icon={icon}
        onClick={onClick}
        disabled={disabled}
        aria-label={ariaLabel}
        className={cx(styles.splitMain, !outlined && styles.splitGap)}
      >
        {children}
      </Button>
      <Menu
        items={items}
        placement={placement}
        minWidth={minWidth}
        aria-label={splitLabel}
        trigger={(props) => (
          <IconButton
            {...props}
            icon={splitIcon}
            label={splitLabel}
            variant={variant}
            disabled={disabled}
            className={styles.splitToggle}
          />
        )}
      />
    </span>
  );
}
