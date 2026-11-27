import { Children, createContext, isValidElement, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import type {
  FocusEvent,
  HTMLAttributes,
  KeyboardEvent,
  MouseEvent,
  PointerEvent,
  ReactElement,
  ReactNode,
  Ref,
} from 'react';
import { cx } from '../../utils/cx';
import { mergeRefs, useControllableState, useIsoLayoutEffect } from '../../utils/hooks';
import { Checkbox } from '../Checkbox/Checkbox';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import styles from './List.module.css';

export type ListVariant = 'filled' | 'outline' | 'ghost';
export type ListItemGap = 'none' | 'sm' | 'md' | 'lg';
export type ListDragBehavior = 'dynamic' | 'separator';
export type ListActionAlignment = 'center' | 'start';

/** Reported after an item was dragged to a new place (iX `itemOrderChange`). */
export interface ListItemOrderChange {
  /** The React key of the moved item. */
  key: string;
  oldIndex: number;
  newIndex: number;
}

/** Item settings a List hands down to items that don't set their own. */
interface ItemDefaults {
  variant?: ListVariant;
  active?: boolean;
  disabled?: boolean;
  checkbox?: boolean;
  divider?: boolean;
  actionOnHover?: boolean;
  actionSlotAlignment?: ListActionAlignment;
}

interface ListContextValue {
  defaults: ItemDefaults;
  draggable: boolean;
  /** The item (by its internal id) that holds the list's single tab stop. */
  activeId: string | null;
  setActiveId: (id: string) => void;
  /** The item (by its order key) being reordered. */
  reorderingKey: string | null;
}

const ListContext = createContext<ListContextValue | null>(null);
/** The order key of the item a List child renders. */
const ListSlotContext = createContext<string | null>(null);

const ACTION_FOCUSABLE = [
  'button:not(:disabled)',
  'a[href]',
  'input:not(:disabled)',
  'select:not(:disabled)',
  'textarea:not(:disabled)',
  '[contenteditable="true"]',
  '[data-ixa-roving]',
  '[tabindex]:not([tabindex="-1"])',
].join(',');
const INTERACTIVE = 'button, a[href], input, select, textarea, [contenteditable="true"]';
const TEXT_ENTRY = 'input:not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"]';

const isActivationKey = (event: KeyboardEvent) => event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar';

function format(template: string, values: Record<string, string | number>): string {
  return Object.entries(values).reduce((text, [name, value]) => text.split(`{${name}}`).join(String(value)), template);
}

/** Children.toArray keys ('.$id', '.0') back to the key the app wrote. */
function appKey(key: string): string {
  if (!key.startsWith('.$')) return key;
  return key.slice(2).replace(/=[02]/g, (match) => (match === '=0' ? '=' : ':'));
}

function sameKeys(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((key, i) => key === b[i]);
}

function moveKey(keys: string[], from: number, to: number): string[] {
  const next = keys.slice();
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/* ------------------------------------------------------------------------------------------------
 * ListItemSeparator (ix-list-item-separator)
 * ---------------------------------------------------------------------------------------------- */

export interface ListItemSeparatorProps {
  className?: string;
}

/** A 1 px line between groups of list items (iX ix-list-item-separator). It stays put when items are reordered. */
export function ListItemSeparator({ className }: ListItemSeparatorProps) {
  return <div className={cx(styles.separator, className)} aria-hidden="true" />;
}

/* ------------------------------------------------------------------------------------------------
 * ListItem (ix-list-item)
 * ---------------------------------------------------------------------------------------------- */

export interface ListItemProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onClick'> {
  /** Main line (iX `label`). */
  label?: ReactNode;
  /** Second line in small secondary text (iX `description`). */
  description?: ReactNode;
  /** 24 px icon before the texts. */
  icon?: IconName;
  /** Accessible name of the icon; without it the icon is decorative. */
  ariaLabelIcon?: string;
  /** filled (iX default, background-1), outline (1 px frame) or ghost (transparent). */
  variant?: ListVariant;
  /** Selected look; with `checkbox` it is the checkbox state (controlled). */
  selected?: boolean;
  defaultSelected?: boolean;
  /** The checkbox changed the selection (iX `selectedChange`). */
  onSelectedChange?: (selected: boolean) => void;
  /** The item can be pressed: hover and press states, and `onItemClick`. */
  active?: boolean;
  disabled?: boolean;
  /** A selection checkbox at the start. */
  checkbox?: boolean;
  /** A 1 px line under the item (ghost variant only). */
  divider?: boolean;
  /** Show `action` only while the item is hovered or focused (mouse devices). */
  actionOnHover?: boolean;
  /** Vertical alignment of `action`. */
  actionSlotAlignment?: ListActionAlignment;
  /** Controls at the end that don't press the item, e.g. icon buttons (iX `action` slot). */
  action?: ReactNode;
  /** The item was pressed (needs `active`) (iX `itemClick`). */
  onItemClick?: () => void;
  /** Accessible name of the checkbox. */
  ariaLabelCheckbox?: string;
  /** Accessible name of the drag handle. */
  ariaLabelDragGripper?: string;
  /** Extra non-interactive content after the texts (iX default slot). */
  children?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

/**
 * One row of a list (iX ix-list-item): 40 px, icon, label and description, actions at the end.
 * Inside a List it takes the list's defaults and its keyboard navigation.
 */
export function ListItem({
  label,
  description,
  icon,
  ariaLabelIcon,
  variant: variantProp,
  selected,
  defaultSelected = false,
  onSelectedChange,
  active: activeProp,
  disabled: disabledProp,
  checkbox: checkboxProp,
  divider: dividerProp,
  actionOnHover: actionOnHoverProp,
  actionSlotAlignment: alignmentProp,
  action,
  onItemClick,
  ariaLabelCheckbox = 'Select list item',
  ariaLabelDragGripper = 'Reorder list item',
  children,
  className,
  onFocus,
  onKeyDown,
  'aria-label': ariaLabel,
  ref,
  ...rest
}: ListItemProps) {
  const list = useContext(ListContext);
  const slotKey = useContext(ListSlotContext);
  const itemId = useId();
  const labelId = `${itemId}-label`;
  const defaults = list?.defaults ?? {};
  const variant = variantProp ?? defaults.variant ?? 'filled';
  const active = activeProp ?? defaults.active ?? false;
  const disabled = disabledProp ?? defaults.disabled ?? false;
  const checkbox = checkboxProp ?? defaults.checkbox ?? false;
  const divider = dividerProp ?? defaults.divider ?? false;
  const actionOnHover = actionOnHoverProp ?? defaults.actionOnHover ?? false;
  const alignment = alignmentProp ?? defaults.actionSlotAlignment ?? 'center';
  const draggable = list?.draggable ?? false;
  const reordering = list !== null && slotKey !== null && list.reorderingKey === slotKey;
  const [isSelected, setSelected] = useControllableState(selected, defaultSelected, onSelectedChange);

  const primaryRef = useRef<HTMLButtonElement | null>(null);
  const gripperRef = useRef<HTMLButtonElement | null>(null);
  const checkboxRef = useRef<HTMLInputElement | null>(null);
  const actionRef = useRef<HTMLDivElement | null>(null);
  const rememberedAction = useRef<HTMLElement | null>(null);
  const [controlStop, setControlStop] = useState<'gripper' | 'checkbox'>('gripper');

  const isTabStop = !disabled && (list ? list.activeId === itemId : true);
  const hasGripper = draggable && !disabled;
  const hasCheckbox = checkbox && !disabled;
  const control = controlStop === 'checkbox' ? (hasCheckbox ? 'checkbox' : hasGripper ? 'gripper' : null) : hasGripper ? 'gripper' : hasCheckbox ? 'checkbox' : null;

  const actionElements = () =>
    Array.from(actionRef.current?.querySelectorAll<HTMLElement>(ACTION_FOCUSABLE) ?? []).filter(
      (element) => !(element as HTMLButtonElement).disabled,
    );
  const controlElements = () =>
    [hasGripper ? gripperRef.current : null, hasCheckbox ? checkboxRef.current : null].filter(
      (element): element is HTMLButtonElement | HTMLInputElement => element !== null,
    );

  // One tab stop per group (as iX): the remembered action is tabbable on the active item only.
  useIsoLayoutEffect(() => {
    const elements = actionElements();
    if (!rememberedAction.current || !elements.includes(rememberedAction.current)) rememberedAction.current = elements[0] ?? null;
    for (const element of elements) {
      element.setAttribute('data-ixa-roving', '');
      element.tabIndex = isTabStop && element === rememberedAction.current ? 0 : -1;
    }
  });

  const focusInGroup = (elements: HTMLElement[], index: number) => {
    const target = elements[index];
    if (!target) return;
    if (target === gripperRef.current) setControlStop('gripper');
    else if (target === checkboxRef.current) setControlStop('checkbox');
    else {
      rememberedAction.current = target;
      for (const element of elements) element.tabIndex = element === target ? 0 : -1;
    }
    target.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || disabled || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
    const target = event.target as HTMLElement;
    const controls = controlElements();
    const actions = actionElements();
    if (target === primaryRef.current) {
      if (event.key !== 'ArrowRight') return;
      const group: HTMLElement[] = controls.length ? controls : actions;
      if (!group.length) return;
      event.preventDefault();
      focusInGroup(group, 0);
      return;
    }
    for (const group of [controls, actions] as HTMLElement[][]) {
      const index = group.findIndex((element) => element === target || element.contains(target));
      if (index < 0) continue;
      if (target.matches(TEXT_ENTRY)) return;
      event.preventDefault();
      const offset = event.key === 'ArrowRight' ? 1 : -1;
      focusInGroup(group, (index + offset + group.length) % group.length);
      return;
    }
  };

  const handleFocus = (event: FocusEvent<HTMLDivElement>) => {
    onFocus?.(event);
    if (disabled) return;
    const target = event.target as HTMLElement;
    if (target === gripperRef.current) setControlStop('gripper');
    else if (target === checkboxRef.current) setControlStop('checkbox');
    else {
      const actionTarget = actionElements().find((element) => element === target || element.contains(target));
      if (actionTarget) rememberedAction.current = actionTarget;
    }
    if (list && list.activeId !== itemId) list.setActiveId(itemId);
  };

  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!active || disabled) return;
    // Controls in the item (actions, checkbox, handle) keep their own clicks.
    const hit = (event.target as HTMLElement).closest(INTERACTIVE);
    if (hit && hit !== primaryRef.current && event.currentTarget.contains(hit)) return;
    onItemClick?.();
  };

  const hasLabel = label !== undefined && label !== null && label !== '';
  const hasStandardContent = Boolean(icon) || hasLabel || (description !== undefined && description !== null);

  return (
    <div
      ref={ref}
      role="listitem"
      aria-disabled={disabled || undefined}
      data-ixa-list-item={itemId}
      data-ixa-key={slotKey ?? undefined}
      data-ixa-label={typeof label === 'string' ? label : undefined}
      data-disabled={disabled || undefined}
      className={cx(
        styles.item,
        styles[variant],
        active && styles.active,
        disabled && styles.disabled,
        isSelected && styles.selected,
        divider && styles.divider,
        draggable && styles.draggable,
        reordering && styles.dragging,
        actionOnHover && styles.actionOnHover,
        alignment === 'start' && styles.alignStart,
        className,
      )}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onFocus={handleFocus}
      {...rest}
    >
      <div className={styles.surface}>
        <button
          ref={primaryRef}
          type="button"
          className={styles.primary}
          tabIndex={isTabStop ? 0 : -1}
          disabled={disabled}
          data-ixa-primary=""
          aria-pressed={!checkbox && (active || isSelected) ? isSelected : undefined}
          aria-labelledby={hasLabel && !ariaLabel ? labelId : undefined}
          aria-label={ariaLabel}
        >
          {hasStandardContent && (
            <span className={styles.standardContent}>
              {icon && <Icon name={icon} size="lg" label={ariaLabelIcon} className={styles.itemIcon} />}
              <span className={styles.textContent}>
                {hasLabel && (
                  <span id={labelId} className={styles.label}>
                    {label}
                  </span>
                )}
                {description !== undefined && description !== null && <span className={styles.description}>{description}</span>}
              </span>
            </span>
          )}
          {children}
        </button>
        {draggable && (
          <button
            ref={gripperRef}
            type="button"
            className={styles.gripper}
            tabIndex={isTabStop && control === 'gripper' ? 0 : -1}
            disabled={!hasGripper}
            data-ixa-gripper=""
            aria-pressed={reordering}
            aria-label={ariaLabelDragGripper}
          >
            <Icon name="drag-gripper" size="sm" className={styles.gripperIcon} />
          </button>
        )}
        {checkbox && (
          <Checkbox
            ref={checkboxRef}
            className={styles.selectionCheckbox}
            checked={isSelected}
            disabled={disabled}
            tabIndex={isTabStop && control === 'checkbox' ? 0 : -1}
            aria-label={ariaLabelCheckbox}
            onChange={(event) => setSelected(event.target.checked)}
          />
        )}
        <div ref={actionRef} className={styles.action} inert={disabled || undefined}>
          {action}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------
 * List (ix-list)
 * ---------------------------------------------------------------------------------------------- */

export interface ListProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Default variant of the items. */
  variant?: ListVariant;
  /** Default for the items' `active`. */
  active?: boolean;
  /** Default for the items' `checkbox`. */
  checkbox?: boolean;
  /** Default for the items' `disabled`. */
  disabled?: boolean;
  /** Lines between ghost items. */
  divider?: boolean;
  /** Default for the items' `actionOnHover`. */
  actionOnHover?: boolean;
  /** Default for the items' `actionSlotAlignment`. */
  actionSlotAlignment?: ListActionAlignment;
  /** Space between items: none, sm 4 px (iX default), md 8 px, lg 12 px. */
  itemGap?: ListItemGap;
  /**
   * Items get a drag handle: drag it, or focus it and press Space, move with the arrows, drop
   * with Space or Enter (Escape cancels). Reordering works on direct `ListItem` children with keys.
   */
  draggable?: boolean;
  /** dynamic (iX default): the other items make room. separator: a line shows where it lands. */
  dragBehavior?: ListDragBehavior;
  /**
   * An item was moved. Apply the move to your data (the list keeps showing the new order until
   * you do, and follows your order afterwards).
   */
  onItemOrderChange?: (change: ListItemOrderChange) => void;
  /** Name of an item without a text label in announcements. */
  i18nListItem?: string;
  i18nReorderLifted?: string;
  i18nReorderPosition?: string;
  i18nReorderDropped?: string;
  i18nReorderCancelled?: string;
  /** ListItem and ListItemSeparator elements. */
  children?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

interface Reorder {
  key: string;
  mode: 'keyboard' | 'pointer';
  startKeys: string[];
  startOrder: OrderState | null;
}

interface OrderState {
  /** The app's key order the reorder was made on. */
  base: string[];
  keys: string[];
}

interface PointerDrag {
  key: string;
  pointerId: number;
  startY: number;
  items: HTMLElement[];
  rects: DOMRect[];
  from: number;
  to: number;
  shift: number;
}

/**
 * A vertical list of items (iX ix-list): 40 px rows with icon, label, description and trailing
 * actions; filled, outline or ghost; optional selection checkboxes and drag-to-reorder.
 * Arrow keys and Home/End move between items; Left/Right reach an item's controls.
 */
export function List({
  variant,
  active,
  checkbox,
  disabled,
  divider = false,
  actionOnHover,
  actionSlotAlignment,
  itemGap = 'sm',
  draggable = false,
  dragBehavior = 'dynamic',
  onItemOrderChange,
  i18nListItem = 'List item',
  i18nReorderLifted = '{item} lifted. Use arrow keys to move, Enter or Space to drop, and Escape to cancel.',
  i18nReorderPosition = '{item}, position {position} of {total}',
  i18nReorderDropped = '{item} dropped at position {position} of {total}.',
  i18nReorderCancelled = '{item} reorder cancelled.',
  children,
  className,
  onKeyDown,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onBlur,
  ref,
  ...rest
}: ListProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const mergedRef = useMemo(() => mergeRefs(listRef, ref), [ref]);
  const dropLineRef = useRef<HTMLDivElement | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [order, setOrder] = useState<OrderState | null>(null);
  const [reorder, setReorder] = useState<Reorder | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const pointerDrag = useRef<PointerDrag | null>(null);
  const focusGripperOf = useRef<string | null>(null);

  const childArray = Children.toArray(children);
  const slots: number[] = [];
  childArray.forEach((child, i) => {
    if (isValidElement(child) && child.type !== ListItemSeparator) slots.push(i);
  });
  const itemKeys = slots.map((i) => String((childArray[i] as ReactElement).key));
  const effectiveKeys = order && sameKeys(order.base, itemKeys) ? order.keys : itemKeys;

  // The app changed its items (e.g. applied the move): follow its order from now on.
  useEffect(() => {
    if (order && !sameKeys(order.base, itemKeys)) setOrder(null);
  });

  const items = () =>
    Array.from(listRef.current?.querySelectorAll<HTMLElement>('[data-ixa-list-item]') ?? []).filter(
      (element) => element.closest('[data-ixa-list]') === listRef.current && !element.hidden,
    );
  const enabledItems = () => items().filter((element) => !element.hasAttribute('data-disabled'));
  const labelOf = (key: string) =>
    listRef.current?.querySelector(`[data-ixa-key="${key.replace(/["\\]/g, '\\$&')}"]`)?.getAttribute('data-ixa-label') ||
    i18nListItem;

  // Keep one tab stop: the first enabled item unless another one was focused.
  useIsoLayoutEffect(() => {
    const enabled = enabledItems();
    if (!enabled.some((element) => element.getAttribute('data-ixa-list-item') === activeId)) {
      const first = enabled[0]?.getAttribute('data-ixa-list-item') ?? null;
      if (first !== activeId) setActiveId(first);
    }
    if (focusGripperOf.current !== null) {
      const key = focusGripperOf.current;
      focusGripperOf.current = null;
      const item = listRef.current?.querySelector<HTMLElement>(`[data-ixa-key="${key.replace(/["\\]/g, '\\$&')}"]`);
      item?.querySelector<HTMLElement>('[data-ixa-gripper]')?.focus({ preventScroll: true });
      item?.scrollIntoView?.({ block: 'nearest' });
    }
  });

  const focusItem = (element: HTMLElement) => {
    const id = element.getAttribute('data-ixa-list-item');
    if (id) setActiveId(id);
    element.querySelector<HTMLElement>('[data-ixa-primary]')?.focus({ preventScroll: true });
    element.scrollIntoView?.({ block: 'nearest' });
  };

  const focusRelative = (element: HTMLElement, offset: number) => {
    const enabled = enabledItems();
    const index = enabled.indexOf(element);
    const next = enabled[Math.min(Math.max(index + offset, 0), enabled.length - 1)];
    if (next) focusItem(next);
  };

  const begin = (key: string, mode: Reorder['mode']) => {
    if (!draggable || reorder) return false;
    setReorder({ key, mode, startKeys: effectiveKeys, startOrder: order });
    setAnnouncement(format(i18nReorderLifted, { item: labelOf(key) }));
    return true;
  };

  const commit = (state: Reorder, keys: string[]) => {
    const oldIndex = state.startKeys.indexOf(state.key);
    const newIndex = keys.indexOf(state.key);
    setReorder(null);
    if (!sameKeys(keys, effectiveKeys)) setOrder({ base: itemKeys, keys });
    if (oldIndex !== newIndex) onItemOrderChange?.({ key: appKey(state.key), oldIndex, newIndex });
    setAnnouncement(format(i18nReorderDropped, { item: labelOf(state.key), position: newIndex + 1, total: keys.length }));
  };

  const cancel = (state: Reorder, restoreFocus: boolean) => {
    setOrder(state.startOrder);
    setReorder(null);
    if (restoreFocus && state.mode === 'keyboard') focusGripperOf.current = state.key;
    setAnnouncement(format(i18nReorderCancelled, { item: labelOf(state.key) }));
  };

  const moveByKeyboard = (state: Reorder, offset: number) => {
    const from = effectiveKeys.indexOf(state.key);
    const to = Math.min(Math.max(from + offset, 0), effectiveKeys.length - 1);
    if (from < 0 || to === from) return;
    const keys = moveKey(effectiveKeys, from, to);
    setOrder({ base: itemKeys, keys });
    focusGripperOf.current = state.key;
    setAnnouncement(format(i18nReorderPosition, { item: labelOf(state.key), position: to + 1, total: keys.length }));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    const target = event.target as HTMLElement;
    const item = target.closest<HTMLElement>('[data-ixa-list-item]');
    if (!item || item.closest('[data-ixa-list]') !== listRef.current || item.hasAttribute('data-disabled')) return;
    const key = item.getAttribute('data-ixa-key');
    const onGripper = target.closest('[data-ixa-gripper]') !== null;
    const onPrimary = target.closest('[data-ixa-primary]') !== null;
    const vertical = event.key === 'ArrowDown' || event.key === 'ArrowUp';

    if (reorder && reorder.mode === 'keyboard' && reorder.key === key && (onGripper || onPrimary)) {
      if (vertical) {
        event.preventDefault();
        moveByKeyboard(reorder, event.key === 'ArrowDown' ? 1 : -1);
        return;
      }
      if (isActivationKey(event)) {
        event.preventDefault();
        commit(reorder, effectiveKeys);
        focusGripperOf.current = reorder.key;
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        cancel(reorder, true);
        return;
      }
    }
    if (onGripper && key !== null) {
      if (isActivationKey(event)) {
        event.preventDefault();
        begin(key, 'keyboard');
        return;
      }
      if (vertical) {
        event.preventDefault();
        focusRelative(item, event.key === 'ArrowDown' ? 1 : -1);
        return;
      }
    }
    if (target.matches(TEXT_ENTRY)) return;
    if (vertical) {
      event.preventDefault();
      focusRelative(item, event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const enabled = enabledItems();
      const next = event.key === 'Home' ? enabled[0] : enabled[enabled.length - 1];
      if (next) focusItem(next);
    }
  };

  const clearPointerStyles = (drag: PointerDrag) => {
    for (const element of drag.items) {
      element.style.removeProperty('transform');
      element.classList.remove(styles.pointerDragging);
    }
    listRef.current?.classList.remove(styles.dragActive);
    if (dropLineRef.current) dropLineRef.current.hidden = true;
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    onPointerDown?.(event);
    const gripper = (event.target as HTMLElement).closest<HTMLElement>('[data-ixa-gripper]');
    const item = gripper?.closest<HTMLElement>('[data-ixa-list-item]');
    const key = item?.getAttribute('data-ixa-key');
    if (!gripper || !item || !key || event.button !== 0 || item.hasAttribute('data-disabled')) return;
    // Only the nearest list owns the handle: a nested list's drag bubbles up here too.
    if (item.closest('[data-ixa-list]') !== listRef.current) return;
    const all = items().filter((element) => element.hasAttribute('data-ixa-key'));
    const from = all.indexOf(item);
    if (from < 0 || !begin(key, 'pointer')) return;
    event.preventDefault();
    const rects = all.map((element) => element.getBoundingClientRect());
    const next = rects[from + 1];
    const previous = rects[from - 1];
    const gap = next ? next.top - rects[from].bottom : previous ? rects[from].top - previous.bottom : 0;
    pointerDrag.current = {
      key,
      pointerId: event.pointerId,
      startY: event.clientY,
      items: all,
      rects,
      from,
      to: from,
      shift: rects[from].height + Math.max(gap, 0),
    };
    if (dragBehavior === 'dynamic') {
      item.classList.add(styles.pointerDragging);
      listRef.current?.classList.add(styles.dragActive);
    }
    gripper.setPointerCapture?.(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    onPointerMove?.(event);
    const drag = pointerDrag.current;
    if (!drag || event.pointerId !== drag.pointerId) return;
    event.preventDefault();
    const dy = event.clientY - drag.startY;
    const dragged = drag.rects[drag.from];
    const probe = dragBehavior === 'dynamic' ? dragged.top + dragged.height / 2 + dy : event.clientY;
    let to = 0;
    drag.rects.forEach((rect, i) => {
      if (i !== drag.from && rect.top + rect.height / 2 < probe) to++;
    });
    drag.to = to;
    if (dragBehavior === 'dynamic') {
      drag.items.forEach((element, i) => {
        let offset = 0;
        if (i === drag.from) offset = dy;
        else if (drag.from < i && i <= to) offset = -drag.shift;
        else if (to <= i && i < drag.from) offset = drag.shift;
        if (offset) element.style.transform = `translateY(${offset}px)`;
        else element.style.removeProperty('transform');
      });
      return;
    }
    const list = listRef.current;
    const line = dropLineRef.current;
    if (!list || !line) return;
    const others = drag.rects.filter((_, i) => i !== drag.from);
    const before = others[to - 1];
    const after = others[to];
    const listTop = list.getBoundingClientRect().top;
    const boundary = after ? (before ? (before.bottom + after.top) / 2 : after.top) : before ? before.bottom : listTop;
    const top = Math.min(Math.max(boundary - listTop + list.scrollTop, 0), Math.max(list.scrollHeight - 1, 0));
    line.style.top = `${top}px`;
    line.hidden = false;
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    onPointerUp?.(event);
    const drag = pointerDrag.current;
    if (!drag || event.pointerId !== drag.pointerId || !reorder) return;
    pointerDrag.current = null;
    clearPointerStyles(drag);
    commit(reorder, moveKey(effectiveKeys, drag.from, drag.to));
  };

  const handlePointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    onPointerCancel?.(event);
    const drag = pointerDrag.current;
    if (!drag || event.pointerId !== drag.pointerId || !reorder) return;
    pointerDrag.current = null;
    clearPointerStyles(drag);
    cancel(reorder, false);
  };

  // Leaving the list during a keyboard reorder cancels it (as iX).
  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    onBlur?.(event);
    if (!reorder || reorder.mode !== 'keyboard') return;
    const state = reorder;
    queueMicrotask(() => {
      if (listRef.current && !listRef.current.contains(document.activeElement)) cancel(state, false);
    });
  };

  const contextValue: ListContextValue = {
    defaults: { variant, active, disabled, checkbox, divider, actionOnHover, actionSlotAlignment },
    draggable,
    activeId,
    setActiveId,
    reorderingKey: reorder?.key ?? null,
  };

  const byKey = new Map(slots.map((i) => [String((childArray[i] as ReactElement).key), childArray[i]]));
  const rendered = childArray.slice();
  slots.forEach((childIndex, k) => {
    const key = effectiveKeys[k];
    rendered[childIndex] = (
      <ListSlotContext.Provider key={key} value={key}>
        {byKey.get(key)}
      </ListSlotContext.Provider>
    );
  });

  return (
    <ListContext.Provider value={contextValue}>
      <div
        ref={mergedRef}
        role="list"
        data-ixa-list=""
        className={cx(styles.list, styles[`gap-${itemGap}`], className)}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onBlur={handleBlur}
        onDragStart={(event) => event.preventDefault()}
        {...rest}
      >
        {rendered}
        {draggable && dragBehavior === 'separator' && <div ref={dropLineRef} className={styles.dropLine} hidden aria-hidden="true" />}
      </div>
      {draggable && (
        <div className={styles.announcement} aria-live="polite" aria-atomic="true">
          {announcement}
        </div>
      )}
    </ListContext.Provider>
  );
}
