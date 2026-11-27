import { Children, isValidElement } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import styles from './RangeField.module.css';

/** What the two fields hold (iX type). iX allows date, time and datetime; number and text are additions. */
export type RangeFieldType = 'date-range' | 'time-range' | 'datetime-range' | 'number-range' | 'text-range';

export interface RangeFieldProps extends HTMLAttributes<HTMLDivElement> {
  /**
   * Exactly two fields: the start of the range, then the end (for example two NumberInputs, or
   * the date inputs). Each keeps its own label and validation text.
   */
  children: ReactNode;
  /** What the range holds (iX type). Sets nothing visible; it is kept as `data-type` for styling and tests. */
  type?: RangeFieldType;
  /** Hides the arrow between the two fields; they then sit 8 px apart instead of 4 px (iX hideArrow). */
  hideArrow?: boolean;
}

/** A field "has a label" when its element has a `label` prop: then the arrow and an unlabeled partner move down. */
function hasLabel(node: ReactNode): boolean {
  if (!isValidElement<{ label?: unknown }>(node)) return false;
  const label = node.props.label;
  return label !== undefined && label !== null && label !== false && label !== '';
}

/**
 * Two fields for a from–to range, with an arrow between them (iX range field). It is a group:
 * give it an accessible name with `aria-label` or `aria-labelledby` when the fields' own labels
 * don't say what the range is.
 */
export function RangeField({ children, type, hideArrow = false, className, ...rest }: RangeFieldProps) {
  const items = Children.toArray(children);
  const [first, second] = items;
  const labeled = items.some(hasLabel);
  return (
    <div role="group" data-type={type} className={cx(styles.rangeField, hideArrow && styles.hideArrow, className)} {...rest}>
      <div className={cx(styles.part, labeled && !hasLabel(first) && styles.fallbackLabelMargin)}>{first}</div>
      {!hideArrow && (
        <Icon name="arrow-right" size="md" className={cx(styles.delimiter, labeled && styles.delimiterHasLabel)} />
      )}
      <div className={cx(styles.part, labeled && !hasLabel(second) && styles.fallbackLabelMargin)}>{second}</div>
    </div>
  );
}
