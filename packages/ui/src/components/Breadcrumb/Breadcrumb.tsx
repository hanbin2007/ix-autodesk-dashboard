import { UILink } from '../../provider/LinkContext';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import { Menu } from '../Menu/Menu';
import type { MenuEntry } from '../Menu/Menu';
import styles from './Breadcrumb.module.css';

export interface BreadcrumbItem {
  label: string;
  href?: string;
  /** Icon before the label (iX breadcrumb-item `icon`). */
  icon?: IconName;
  /** Your id for the item, handed back in `onItemClick` (iX `breadcrumbKey`). */
  breadcrumbKey?: string;
}

export interface BreadcrumbProps {
  items: BreadcrumbItem[];
  /** Accessible name of the navigation landmark. */
  'aria-label'?: string;
  className?: string;
  /**
   * Most items shown in the trail (iX default 9). Earlier ones move into a "..." menu at the
   * start (iX `visibleItemCount`).
   */
  visibleItemCount?: number;
  /**
   * Pages one level below the current one (iX `nextItems`). When set, the current page becomes a
   * menu button that lists them.
   */
  nextItems?: BreadcrumbItem[];
  /**
   * A crumb was pressed, in the trail or in the "..." menu (iX `itemClick`). With it, crumbs
   * without `href` become buttons.
   */
  onItemClick?: (item: BreadcrumbItem, index: number) => void;
  /** A next item was chosen (iX `nextClick`). Items with `href` navigate as well. */
  onNextClick?: (item: BreadcrumbItem, index: number) => void;
  /** Accessible name of the "..." button. */
  ariaLabelPreviousButton?: string;
  /** Accessible name of the next-items button. */
  ariaLabelNextButton?: string;
}

/**
 * Where the page sits in the hierarchy (iX breadcrumb): tertiary text buttons with a chevron after
 * each. The last item is the current page. Long trails fold their first items into a "..." menu;
 * `nextItems` turns the current page into a menu of the pages below it.
 */
export function Breadcrumb({
  items,
  className,
  visibleItemCount = 9,
  nextItems = [],
  onItemClick,
  onNextClick,
  ariaLabelPreviousButton = 'Show previous breadcrumb items',
  ariaLabelNextButton = 'Show next breadcrumb items',
  ...rest
}: BreadcrumbProps) {
  const hiddenCount = Math.max(items.length - Math.max(visibleItemCount, 1), 0);
  const hasNext = nextItems.length > 0;

  const toEntry = (item: BreadcrumbItem, index: number, onSelect?: () => void): MenuEntry => ({
    id: `${index}-${item.breadcrumbKey ?? item.label}`,
    label: item.label,
    icon: item.icon,
    href: item.href,
    onSelect,
  });

  const content = (item: BreadcrumbItem, chevron: boolean) => (
    <>
      {item.icon && <Icon name={item.icon} size="md" className={styles.icon} />}
      <span className={styles.content}>{item.label}</span>
      {chevron && <Icon name="chevron-right-small" size="sm" className={styles.chevron} />}
    </>
  );

  return (
    <nav aria-label={rest['aria-label'] ?? 'Breadcrumb'} className={cx(styles.breadcrumb, className)}>
      <ol className={styles.list}>
        {hiddenCount > 0 && (
          <li className={styles.item}>
            <Menu
              aria-label={ariaLabelPreviousButton}
              items={items
                .slice(0, hiddenCount)
                .map((item, index) => toEntry(item, index, () => onItemClick?.(item, index)))}
              trigger={(props) => (
                <button
                  type="button"
                  {...props}
                  aria-label={ariaLabelPreviousButton}
                  className={cx(styles.crumb, styles.link, styles.button, styles.menuCrumb)}
                >
                  <span className={styles.content}>...</span>
                  <Icon name="chevron-right-small" size="sm" className={styles.chevron} />
                </button>
              )}
            />
          </li>
        )}
        {items.slice(hiddenCount).map((item, offset) => {
          const index = hiddenCount + offset;
          const last = index === items.length - 1;
          const key = `${item.breadcrumbKey ?? item.label}-${index}`;
          if (last && hasNext) {
            return (
              <li key={key} className={styles.item}>
                <Menu
                  aria-label={ariaLabelNextButton}
                  items={nextItems.map((next, i) => toEntry(next, i, () => onNextClick?.(next, i)))}
                  trigger={(props) => (
                    <button
                      type="button"
                      {...props}
                      aria-current="page"
                      aria-label={`${item.label}: ${ariaLabelNextButton}`}
                      className={cx(styles.crumb, styles.link, styles.button, styles.menuCrumb)}
                    >
                      {content(item, true)}
                    </button>
                  )}
                />
              </li>
            );
          }
          return (
            <li key={key} className={styles.item}>
              {last ? (
                <span aria-current="page" className={cx(styles.crumb, styles.current)}>
                  {content(item, false)}
                </span>
              ) : item.href ? (
                <UILink
                  href={item.href}
                  className={cx(styles.crumb, styles.link)}
                  onClick={onItemClick ? () => onItemClick(item, index) : undefined}
                >
                  {content(item, true)}
                </UILink>
              ) : onItemClick ? (
                <button
                  type="button"
                  className={cx(styles.crumb, styles.link, styles.button)}
                  onClick={() => onItemClick(item, index)}
                >
                  {content(item, true)}
                </button>
              ) : (
                <span className={cx(styles.crumb, styles.static)}>{content(item, true)}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
