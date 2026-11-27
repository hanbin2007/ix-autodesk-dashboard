import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import styles from './KeyValue.module.css';

export interface KeyValueItem {
  label: ReactNode;
  value: ReactNode;
  icon?: IconName;
  /** Hide this row's divider (iX `hide-divider`). */
  hideDivider?: boolean;
}

type Layout = 'horizontal' | 'vertical' | 'grid';

function KeyValueRow({ item }: { item: KeyValueItem }) {
  return (
    <div className={cx(styles.row, item.icon && styles.withIcon, item.hideDivider && styles.noDivider)}>
      <dt className={styles.label}>
        {item.icon && <Icon name={item.icon} size="md" className={styles.icon} />}
        <span className={styles.labelText}>{item.label}</span>
      </dt>
      <dd className={styles.value}>{item.value}</dd>
    </div>
  );
}

export interface KeyValueListProps extends HTMLAttributes<HTMLDListElement> {
  items: KeyValueItem[];
  /**
   * horizontal: label left, value right of it (iX `label-position="left"`) · vertical: label above
   * value (iX default `top`) · grid: vertical pairs in columns.
   */
  layout?: Layout;
  /** iX naming for the layout: `left` = horizontal, `top` = vertical. Wins over `layout`. */
  labelPosition?: 'left' | 'top';
  /** Columns for the grid layout. */
  columns?: number;
  /** Lines between rows (iX dividers; horizontal and vertical layouts). */
  dividers?: boolean;
  /** iX `striped`: every other row on background-1. */
  striped?: boolean;
}

/** Label–value pairs for object details (iX key-value list). */
export function KeyValueList({
  items,
  layout: layoutProp = 'horizontal',
  labelPosition,
  columns = 2,
  dividers = true,
  striped,
  className,
  style,
  ...rest
}: KeyValueListProps) {
  const layout: Layout = labelPosition ? (labelPosition === 'left' ? 'horizontal' : 'vertical') : layoutProp;
  return (
    <dl
      className={cx(
        styles.list,
        styles[layout],
        dividers && layout !== 'grid' && styles.dividers,
        striped && styles.striped,
        className,
      )}
      style={layout === 'grid' ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, ...style } : style}
      {...rest}
    >
      {items.map((item, index) => (
        <KeyValueRow key={index} item={item} />
      ))}
    </dl>
  );
}

export interface KeyValueProps extends Omit<HTMLAttributes<HTMLDListElement>, 'children'> {
  label: ReactNode;
  value: ReactNode;
  icon?: IconName;
  /** iX `label-position`: top (default, label above value) or left. */
  labelPosition?: 'left' | 'top';
  /** iX `hide-divider`. */
  hideDivider?: boolean;
}

/** One iX key-value pair on its own (use KeyValueList for several). */
export function KeyValue({ label, value, icon, labelPosition = 'top', hideDivider, className, ...rest }: KeyValueProps) {
  const layout: Layout = labelPosition === 'left' ? 'horizontal' : 'vertical';
  return (
    <dl className={cx(styles.list, styles[layout], !hideDivider && styles.dividers, className)} {...rest}>
      <KeyValueRow item={{ label, value, icon }} />
    </dl>
  );
}
