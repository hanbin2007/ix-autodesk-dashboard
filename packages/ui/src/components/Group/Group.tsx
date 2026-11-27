import { Children, createContext, isValidElement, useContext, useId, useRef } from 'react';
import type { ButtonHTMLAttributes, HTMLAttributes, KeyboardEvent, MouseEvent, ReactNode, Ref } from 'react';
import { cx } from '../../utils/cx';
import { useControllableState } from '../../utils/hooks';
import type { Placement } from '../../utils/position';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import { IconButton } from '../IconButton/IconButton';
import { Menu } from '../Menu/Menu';
import type { MenuEntry } from '../Menu/Menu';
import styles from './Group.module.css';

interface GroupContextValue {
  selectedIndex: number | null;
  selectItem: (index: number) => void;
}

const GroupContext = createContext<GroupContextValue | null>(null);
const GroupItemIndexContext = createContext<number | undefined>(undefined);

/* ------------------------------------------------------------------------------------------------
 * GroupContextMenu (ix-group-context-menu)
 * ---------------------------------------------------------------------------------------------- */

export interface GroupContextMenuProps {
  /** The group's actions. */
  items: MenuEntry[];
  /** Accessible name of the button and the menu. */
  label?: string;
  placement?: Placement;
  className?: string;
}

/**
 * The context-menu button of a group (iX ix-group-context-menu): a 32 px subtle icon button that
 * opens a menu, pushed to the end of its row. `Group` renders one in its header from
 * `contextMenu`; place it yourself only for a custom layout.
 */
export function GroupContextMenu({ items, label = 'More actions', placement = 'bottom-start', className }: GroupContextMenuProps) {
  return (
    <div className={cx(styles.contextMenu, className)}>
      <Menu
        items={items}
        placement={placement}
        aria-label={label}
        trigger={(props) => <IconButton {...props} icon="context-menu" label={label} variant="subtle-tertiary" />}
      />
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------
 * GroupItem (ix-group-item)
 * ---------------------------------------------------------------------------------------------- */

export interface GroupItemProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Main text (iX `text`). */
  text?: ReactNode;
  /** Text at the end of the row in the secondary color, e.g. a value (iX `secondaryText`). */
  secondaryText?: ReactNode;
  /** 16 px icon before the text. */
  icon?: IconName;
  /** Accessible name of the icon; without it the icon is decorative. */
  ariaLabelIcon?: string;
  /** Selected look. Inside a `Group` it follows the group's `index` unless set here. */
  selected?: boolean;
  /** The item can't be selected (iX `suppressSelection`). */
  suppressSelection?: boolean;
  /** Position in the group (set by `Group` for direct children; set it yourself when you wrap items). */
  index?: number;
  /** Extra content after the texts (iX default slot). */
  children?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

/** One row of a group (iX ix-group-item): icon and text at the start, a secondary value at the end. */
export function GroupItem({
  text,
  secondaryText,
  icon,
  ariaLabelIcon,
  selected,
  suppressSelection = false,
  disabled = false,
  index,
  children,
  className,
  onClick,
  ref,
  ...rest
}: GroupItemProps) {
  const group = useContext(GroupContext);
  const contextIndex = useContext(GroupItemIndexContext);
  const position = index ?? contextIndex;
  const isSelected =
    !suppressSelection &&
    (selected ?? (group !== null && position !== undefined && group.selectedIndex === position));

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || suppressSelection || disabled) return;
    if (group && position !== undefined) group.selectItem(position);
  };

  return (
    <div className={cx(styles.item, isSelected && styles.itemSelected, className)}>
      <button
        ref={ref}
        type="button"
        className={styles.itemButton}
        disabled={disabled}
        aria-pressed={suppressSelection ? undefined : isSelected}
        onClick={handleClick}
        {...rest}
      >
        <span className={styles.itemIndicator} aria-hidden="true" />
        {icon && <Icon name={icon} size="sm" label={ariaLabelIcon} className={styles.itemIcon} />}
        {text !== undefined && text !== null && (
          <span className={styles.itemText}>
            <span title={typeof text === 'string' ? text : undefined}>{text}</span>
          </span>
        )}
        {secondaryText !== undefined && secondaryText !== null && (
          <span className={styles.itemSecondary}>
            <span title={typeof secondaryText === 'string' ? secondaryText : undefined}>{secondaryText}</span>
          </span>
        )}
        {children}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------
 * Group (ix-group)
 * ---------------------------------------------------------------------------------------------- */

export interface GroupProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'contextMenu'> {
  /** Header title (h4). */
  header?: string;
  /** Second header line (iX `subHeader`). */
  subHeader?: string;
  /** Extra header content after the titles (iX `header` slot). */
  headerContent?: ReactNode;
  /** Whether the items show (controlled). */
  expanded?: boolean;
  /** Whether the items show at first (uncontrolled). iX default: collapsed. */
  defaultExpanded?: boolean;
  /** iX `expandedChanged`. */
  onExpandedChange?: (expanded: boolean) => void;
  /** Whether the whole group is selected (controlled). */
  selected?: boolean;
  defaultSelected?: boolean;
  /** iX `selectGroup`. */
  onSelectedChange?: (selected: boolean) => void;
  /** Index of the selected item, `null` for none (controlled). */
  index?: number | null;
  defaultIndex?: number | null;
  /** iX `selectItem`: pressing the selected item again clears it (`null`). */
  onIndexChange?: (index: number | null) => void;
  /** The header can't be selected; pressing it opens and closes the group instead. */
  suppressHeaderSelection?: boolean;
  /** Pressing the header also opens and closes the group. */
  expandOnHeaderClick?: boolean;
  /** Actions in a context menu at the end of the header (iX `dropdown` slot). */
  contextMenu?: MenuEntry[];
  /** Accessible name of the context-menu button. */
  contextMenuLabel?: string;
  /** Footer row after the items (iX `footer` slot). */
  footer?: ReactNode;
  /** Accessible name of the header select button (default: `header`). */
  ariaLabelSelect?: string;
  /** Accessible name of the expand button (default: `header`). */
  ariaLabelExpand?: string;
  /** Stretch to the parent's width instead of iX's 320 px. */
  fill?: boolean;
  /** The group items (`GroupItem`); other children render as they are. */
  children?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

/**
 * A collapsible list with a selectable header (iX ix-group): a 64 px header with chevron, title and
 * sub-header, then 40 px item rows separated by 1 px of the surface behind. Escape inside an open
 * group closes it.
 */
export function Group({
  header,
  subHeader,
  headerContent,
  expanded: expandedProp,
  defaultExpanded = false,
  onExpandedChange,
  selected: selectedProp,
  defaultSelected = false,
  onSelectedChange,
  index: indexProp,
  defaultIndex = null,
  onIndexChange,
  suppressHeaderSelection = false,
  expandOnHeaderClick = false,
  contextMenu,
  contextMenuLabel,
  footer,
  ariaLabelSelect,
  ariaLabelExpand,
  fill,
  children,
  className,
  onKeyDown,
  ref,
  ...rest
}: GroupProps) {
  const id = useId();
  const contentId = `${id}-content`;
  const headerContentId = `${id}-header`;
  const expandRef = useRef<HTMLButtonElement | null>(null);
  const [expanded, setExpanded] = useControllableState(expandedProp, defaultExpanded, onExpandedChange);
  const [selected, setSelected] = useControllableState(selectedProp, defaultSelected, onSelectedChange);
  const [index, setIndex] = useControllableState<number | null>(indexProp, defaultIndex, onIndexChange);

  const hasItems = Children.toArray(children).length > 0;

  const toggleExpanded = () => setExpanded(!expanded);

  const onHeaderClick = () => {
    if (suppressHeaderSelection) {
      toggleExpanded();
      return;
    }
    setSelected(!selected);
    if (index !== null) setIndex(null);
    if (expandOnHeaderClick) toggleExpanded();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (event.key !== 'Escape' || event.defaultPrevented || !expanded) return;
    event.preventDefault();
    setExpanded(false);
    if (hasItems) expandRef.current?.focus();
  };

  let itemCount = 0;
  const content = Children.map(children, (child) => {
    if (isValidElement(child) && child.type === GroupItem) {
      const position = itemCount++;
      return <GroupItemIndexContext.Provider value={position}>{child}</GroupItemIndexContext.Provider>;
    }
    return child;
  });

  const selectLabel = ariaLabelSelect || header || undefined;
  const headerText = (
    <div className={styles.headerContent} id={headerContentId}>
      {header && (
        <div className={styles.propsContainer} aria-hidden={!suppressHeaderSelection && selectLabel ? true : undefined}>
          <div className={styles.title}>
            <span title={header}>{header}</span>
          </div>
          <div className={styles.subheader} title={subHeader}>
            {subHeader}
          </div>
        </div>
      )}
      {headerContent}
    </div>
  );

  return (
    <GroupContext.Provider value={{ selectedIndex: index, selectItem: (i) => setIndex(i === index ? null : i) }}>
      <div ref={ref} className={cx(styles.group, fill && styles.fill, className)} onKeyDown={handleKeyDown} {...rest}>
        <div className={cx(styles.header, selected && styles.selected)}>
          <div className={styles.headerClickable}>
            <div className={cx(styles.indicator, index !== null && styles.indicatorItemSelected)} />
            <div className={styles.headerActions}>
              {suppressHeaderSelection ? (
                <div className={styles.selectArea} onClick={onHeaderClick}>
                  {headerText}
                </div>
              ) : (
                <div className={styles.selectArea}>
                  <button
                    type="button"
                    className={styles.selectButton}
                    aria-pressed={selected}
                    aria-label={selectLabel}
                    aria-labelledby={selectLabel ? undefined : headerContentId}
                    onClick={onHeaderClick}
                  />
                  {headerText}
                </div>
              )}
              <button
                ref={expandRef}
                type="button"
                className={cx(styles.expandButton, !hasItems && styles.hidden)}
                aria-expanded={expanded}
                aria-controls={contentId}
                aria-label={ariaLabelExpand || header || 'Expand group'}
                onClick={(event) => {
                  event.stopPropagation();
                  toggleExpanded();
                }}
              >
                <Icon name={expanded ? 'chevron-up-small' : 'chevron-down-small'} className={styles.expandIcon} />
              </button>
            </div>
          </div>
          {contextMenu && contextMenu.length > 0 && <GroupContextMenu items={contextMenu} label={contextMenuLabel} />}
        </div>
        <div id={contentId} className={styles.content} hidden={!expanded}>
          {content}
          {footer !== undefined && footer !== null && (
            <div className={cx(styles.item, styles.footerItem)}>
              <div className={styles.footer}>{footer}</div>
            </div>
          )}
        </div>
      </div>
    </GroupContext.Provider>
  );
}
