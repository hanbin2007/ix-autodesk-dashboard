import { useId, useRef } from 'react';
import type { HTMLAttributes, KeyboardEvent, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { useControllableState } from '../../utils/hooks';
import { Badge } from '../Badge/Badge';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import styles from './Tabs.module.css';

export interface TabItem<V extends string = string> {
  value: V;
  /** The tab text. With `iconOnly` or `rounded` tabs it is the accessible name only. */
  label: string;
  icon?: IconName;
  /** A count shown after the label (iX accent outline pill; under the circle for rounded tabs). */
  counter?: number;
  disabled?: boolean;
  /** Show only the icon (iX icon-only tab); `label` becomes the accessible name. */
  iconOnly?: boolean;
}

export interface TabsProps<V extends string = string> {
  items: ReadonlyArray<TabItem<V>>;
  value?: V;
  defaultValue?: V;
  onChange?: (value: V) => void;
  'aria-label': string;
  /** Pass the same id to each TabPanel's `tabsId`. */
  id?: string;
  /** Fill the full width (iX `layout="stretched"`). */
  stretched?: boolean;
  /** iX layout: auto (default) or stretched. Same as `stretched`. */
  layout?: 'auto' | 'stretched';
  /** md: 40px tabs (iX default) · sm: 32px tabs (iX `small`). */
  size?: 'sm' | 'md';
  /** iX `rounded`: icon tabs drawn as 48px circles. Give every item an icon. */
  rounded?: boolean;
  /** iX `placement`: where the line and the selection indicator sit. */
  placement?: 'bottom' | 'top';
  className?: string;
}

export const tabId = (tabsId: string, value: string) => `${tabsId}-tab-${value}`;
export const panelId = (tabsId: string, value: string) => `${tabsId}-panel-${value}`;

/**
 * Splits related content into sections on one page (iX tabs). Keep labels to one or two words.
 * Render the content in TabPanel elements with the same `tabsId`.
 */
export function Tabs<V extends string = string>({
  items,
  value,
  defaultValue,
  onChange,
  id,
  stretched,
  layout,
  size = 'md',
  rounded,
  placement = 'bottom',
  className,
  ...rest
}: TabsProps<V>) {
  const autoId = useId();
  const tabsId = id ?? autoId;
  const firstEnabled = items.find((item) => !item.disabled);
  const [current, setCurrent] = useControllableState<V | undefined>(
    value,
    defaultValue ?? firstEnabled?.value,
    (next) => {
      if (next !== undefined) onChange?.(next);
    },
  );
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const currentItem = items.find((item) => item.value === current);
  // Uncontrolled tabs whose value is gone (items changed) fall back to the first enabled tab.
  const selectedValue = currentItem ? current : value === undefined ? firstEnabled?.value : undefined;
  // Roving tabindex: the selected tab, or the first enabled one when the selection is missing or disabled.
  const selectedItem = items.find((item) => item.value === selectedValue);
  const tabbableValue = selectedItem && !selectedItem.disabled ? selectedItem.value : firstEnabled?.value;

  const focusTab = (index: number) => {
    const item = items[index];
    if (!item || item.disabled) return false;
    setCurrent(item.value);
    refs.current[index]?.focus();
    return true;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const count = items.length;
    let order: number[] = [];
    if (event.key === 'ArrowRight') order = items.map((_, i) => (index + 1 + i) % count);
    else if (event.key === 'ArrowLeft') order = items.map((_, i) => (index - 1 - i + count * 2) % count);
    else if (event.key === 'Home') order = items.map((_, i) => i);
    else if (event.key === 'End') order = items.map((_, i) => count - 1 - i);
    else return;
    event.preventDefault();
    order.some(focusTab);
  };

  if (items.length === 0) return null;

  return (
    <div
      role="tablist"
      aria-label={rest['aria-label']}
      aria-orientation="horizontal"
      className={cx(
        styles.tablist,
        (stretched || layout === 'stretched') && styles.stretched,
        styles[size],
        rounded && styles.rounded,
        styles[placement],
        className,
      )}
    >
      {items.map((item, index) => {
        const selected = item.value === selectedValue;
        const iconOnly = Boolean(rounded || (item.iconOnly && item.icon));
        return (
          <button
            key={item.value}
            ref={(node) => {
              refs.current[index] = node;
            }}
            id={tabId(tabsId, item.value)}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={panelId(tabsId, item.value)}
            // Icon-only tabs are named by their label, with the count when there is one.
            aria-label={iconOnly ? (item.counter !== undefined ? `${item.label}, ${item.counter}` : item.label) : undefined}
            tabIndex={item.value === tabbableValue ? 0 : -1}
            disabled={item.disabled}
            className={cx(
              styles.tab,
              selected && styles.selected,
              iconOnly && !rounded && styles.iconOnly,
            )}
            onClick={() => setCurrent(item.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {rounded ? (
              <span className={styles.circle}>{item.icon && <Icon name={item.icon} size="xl" />}</span>
            ) : (
              <>
                {item.icon && <Icon name={item.icon} size="md" />}
                {!iconOnly && <span className={styles.text}>{item.label}</span>}
              </>
            )}
            {/* iX drops a zero count on ordinary tabs and keeps it on rounded ones. */}
            {item.counter !== undefined &&
              (rounded || item.counter !== 0) &&
              (rounded ? (
                <span className={styles.roundedCounter}>{item.counter}</span>
              ) : (
                <Badge type="label" variant="accent" outline className={styles.counter}>
                  {item.counter}
                </Badge>
              ))}
          </button>
        );
      })}
    </div>
  );
}

export interface TabPanelProps extends HTMLAttributes<HTMLDivElement> {
  tabsId: string;
  value: string;
  /** Whether this panel's tab is the selected one. */
  active: boolean;
  children: ReactNode;
}

export function TabPanel({ tabsId, value, active, children, className, ...rest }: TabPanelProps) {
  return (
    <div
      role="tabpanel"
      id={panelId(tabsId, value)}
      aria-labelledby={tabId(tabsId, value)}
      hidden={!active}
      tabIndex={0}
      className={cx(styles.panel, className)}
      {...rest}
    >
      {active && children}
    </div>
  );
}
