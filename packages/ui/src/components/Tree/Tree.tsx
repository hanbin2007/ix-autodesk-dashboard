import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, FocusEvent, HTMLAttributes, KeyboardEvent, MouseEvent, ReactNode, Ref } from 'react';
import { cx } from '../../utils/cx';
import { mergeRefs, useControllableState, useIsoLayoutEffect } from '../../utils/hooks';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import styles from './Tree.module.css';

/* ------------------------------------------------------------------------------------------------
 * Data
 * ---------------------------------------------------------------------------------------------- */

/** One node of a nested tree (`items`). Ids must be unique in the whole tree. */
export interface TreeNode<T = unknown> {
  id: string;
  /** Text of the row (iX default item: `data.name`). Also used for type-ahead. */
  label: string;
  /** Icon before the label (an addition: iX shows icons only through a custom renderItem). */
  icon?: IconName;
  children?: TreeNode<T>[];
  /**
   * Shows the expand control even while `children` is empty or not loaded yet, for lazy loading:
   * load the children in `onNodeToggle`. Defaults to `children.length > 0`.
   */
  hasChildren?: boolean;
  /** No selection and no expansion; the row stays focusable (iX tree-item `disabled`). */
  disabled?: boolean;
  /** Anything the app wants back in `renderItem` and the events. */
  data?: T;
}

/** One entry of iX's flat tree model (`model`): children are listed by id. */
export interface TreeModelItem<T = unknown> {
  id: string;
  data: T;
  hasChildren: boolean;
  children: string[];
  disabled?: boolean;
}

/** iX's flat tree model: every node by id; the `root` entry itself is not shown. */
export type TreeModel<T = unknown> = Record<string, TreeModelItem<T>>;

/** A node as handed to `renderItem` and the events. */
export interface TreeRenderNode<T = unknown> {
  id: string;
  label: string;
  icon?: IconName;
  data?: T;
  /** 0 for the top level. */
  level: number;
  hasChildren: boolean;
  disabled: boolean;
}

/** The row state handed to `renderItem` (iX TreeItemContext). */
export interface TreeItemState {
  expanded: boolean;
  selected: boolean;
  disabled: boolean;
}

interface Entry<T> {
  id: string;
  label: string;
  icon?: IconName;
  data?: T;
  disabled: boolean;
  hasChildren: boolean;
  childIds: string[];
  parentId: string | null;
}

interface Index<T> {
  entries: Map<string, Entry<T>>;
  rootIds: string[];
}

interface Row {
  id: string;
  level: number;
  posinset: number;
  setsize: number;
}

function indexFromItems<T>(items: TreeNode<T>[]): Index<T> {
  const entries = new Map<string, Entry<T>>();
  const add = (nodes: TreeNode<T>[], parentId: string | null) => {
    for (const node of nodes) {
      const children = node.children ?? [];
      entries.set(node.id, {
        id: node.id,
        label: node.label,
        icon: node.icon,
        data: node.data,
        disabled: Boolean(node.disabled),
        hasChildren: node.hasChildren ?? children.length > 0,
        childIds: children.map((child) => child.id),
        parentId,
      });
      add(children, node.id);
    }
  };
  add(items, null);
  return { entries, rootIds: items.map((item) => item.id) };
}

function defaultModelLabel(item: TreeModelItem<unknown>): string {
  const name = (item.data as { name?: unknown } | null | undefined)?.name;
  return name === undefined || name === null ? item.id : String(name);
}

function indexFromModel<T>(model: TreeModel<T>, root: string, getLabel: (item: TreeModelItem<T>) => string): Index<T> {
  const entries = new Map<string, Entry<T>>();
  const own = (id: string) => (Object.hasOwn(model, id) ? model[id] : undefined);
  const rootItem = own(root);
  const rootIds = rootItem?.children ?? [];
  const pending: Array<[string, string | null]> = rootIds.map((id) => [id, null]);
  for (let next = 0; next < pending.length; next++) {
    const [id, parentId] = pending[next];
    const item = own(id);
    if (!item || entries.has(id)) continue;
    entries.set(id, {
      id,
      label: getLabel(item),
      data: item.data,
      disabled: Boolean(item.disabled),
      hasChildren: item.hasChildren,
      childIds: item.children ?? [],
      parentId,
    });
    for (const child of item.children ?? []) pending.push([child, id]);
  }
  return { entries, rootIds };
}

/** The rows on screen: every node whose ancestors are all expanded, in order. */
function flatten<T>(index: Index<T>, expanded: Set<string>): Row[] {
  const rows: Row[] = [];
  const seen = new Set<string>();
  const walk = (ids: string[], level: number) => {
    ids.forEach((id, position) => {
      const entry = index.entries.get(id);
      // The model must be acyclic; a repeated id is skipped instead of looping forever.
      if (!entry || seen.has(id)) return;
      seen.add(id);
      rows.push({ id, level, posinset: position + 1, setsize: ids.length });
      if (entry.hasChildren && expanded.has(id)) walk(entry.childIds, level + 1);
    });
  };
  walk(index.rootIds, 0);
  return rows;
}

/* ------------------------------------------------------------------------------------------------
 * TreeItem (ix-tree-item)
 * ---------------------------------------------------------------------------------------------- */

const INTERACTIVE = 'button, a[href], input, select, textarea, [contenteditable="true"]';

export interface TreeItemProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Row text (iX `text`). */
  text?: ReactNode;
  /** Icon before the text. */
  icon?: IconName;
  /** Shows the expand chevron (iX `hasChildren`). */
  hasChildren?: boolean;
  expanded?: boolean;
  selected?: boolean;
  /** No selection and no expansion; stays focusable (iX `disabled`). */
  disabled?: boolean;
  /** Nesting depth from 0; each level indents 16 px. */
  level?: number;
  /** The chevron was pressed (iX `toggle` event). */
  onToggle?: () => void;
  /** The row was pressed anywhere but the chevron, or Enter/Space was pressed on it (iX `itemClick`). */
  onItemClick?: () => void;
  /** Accessible name of the chevron while collapsed (iX `ariaLabelTreeCollapsed`). */
  expandLabel?: string;
  /** Accessible name of the chevron while expanded (iX `ariaLabelTreeExpanded`). */
  collapseLabel?: string;
  /** Custom content after the text (iX default slot). */
  children?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

/**
 * One row of a tree (iX ix-tree-item): 32 px high, a 32 px chevron column, then the text.
 * `Tree` renders these for you; use it directly only inside your own `role="tree"`.
 */
export function TreeItem({
  text,
  icon,
  hasChildren = false,
  expanded = false,
  selected = false,
  disabled = false,
  level = 0,
  onToggle,
  onItemClick,
  expandLabel = 'Expand tree item',
  collapseLabel = 'Collapse tree item',
  children,
  className,
  style,
  onClick,
  onKeyDown,
  ref,
  ...rest
}: TreeItemProps) {
  // The row is named by its content only, not by the chevron's "Expand tree item".
  const labelId = useId();
  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || disabled) return;
    // Controls inside custom content keep their own clicks.
    const control = (event.target as HTMLElement).closest(INTERACTIVE);
    if (control && control !== event.currentTarget && event.currentTarget.contains(control)) return;
    onItemClick?.();
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!disabled) onItemClick?.();
    }
  };
  return (
    <div
      ref={ref}
      role="treeitem"
      aria-selected={selected}
      aria-expanded={hasChildren ? expanded : undefined}
      aria-disabled={disabled || undefined}
      aria-labelledby={rest['aria-label'] ? undefined : labelId}
      tabIndex={0}
      className={cx(styles.item, selected && styles.selected, disabled && styles.disabled, className)}
      style={{ '--ixa-tree-level': level, ...style } as CSSProperties}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      {...rest}
    >
      <div className={styles.toggleContainer}>
        {hasChildren && (
          <span
            className={styles.toggle}
            role="button"
            tabIndex={-1}
            aria-label={expanded ? collapseLabel : expandLabel}
            aria-expanded={expanded}
            aria-disabled={disabled || undefined}
            // Keep focus on the row: the chevron is a mouse shortcut, keyboard users use the arrows.
            onMouseDown={(event) => event.preventDefault()}
            onClick={(event) => {
              event.stopPropagation();
              if (!disabled) onToggle?.();
            }}
          >
            <Icon name="chevron-right-small" size="lg" className={cx(styles.chevron, expanded && styles.chevronDown)} />
          </span>
        )}
      </div>
      <div className={styles.nodeContainer} id={labelId}>
        {icon && <Icon name={icon} size="sm" className={styles.nodeIcon} />}
        {text !== undefined && text !== null && <div className={styles.text}>{text}</div>}
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------
 * Tree (ix-tree)
 * ---------------------------------------------------------------------------------------------- */

export interface TreeProps<T = unknown> extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onKeyDown'> {
  /** The nodes as a nested array. Use this or `model`. */
  items?: TreeNode<T>[];
  /** iX's flat model (`{ [id]: { id, data, hasChildren, children } }`). Use this or `items`. */
  model?: TreeModel<T>;
  /** Id of the model entry whose children form the top level; it is not shown (iX default 'root'). */
  root?: string;
  /** Row text for model entries (default: `data.name`, as iX's default item). */
  getLabel?: (item: TreeModelItem<T>) => string;
  /** Ids of the open nodes (controlled). */
  expandedIds?: string[];
  /** Ids of the nodes open at first (uncontrolled). */
  defaultExpandedIds?: string[];
  onExpandedChange?: (expandedIds: string[]) => void;
  /** The selected node (controlled); `null` for none. iX selects one node at a time. */
  selectedId?: string | null;
  defaultSelectedId?: string | null;
  onSelectedChange?: (id: string | null) => void;
  /** Set false to leave selection to the app (clicks still fire `onNodeClick`). Default true. */
  selectable?: boolean;
  /** A click on a parent row also opens or closes it (iX `toggleOnItemClick`). */
  toggleOnItemClick?: boolean;
  /** A node was opened or closed (iX `nodeToggled`). */
  onNodeToggle?: (id: string, expanded: boolean, node: TreeRenderNode<T>) => void;
  /** A row was pressed or activated with Enter/Space (iX `nodeClicked`). */
  onNodeClick?: (id: string, node: TreeRenderNode<T>) => void;
  /** Custom row content in place of the label (iX `renderItem`); the chevron and indent stay. */
  renderItem?: (node: TreeRenderNode<T>, state: TreeItemState) => ReactNode;
  /** Accessible name of the chevron while collapsed. */
  expandLabel?: string;
  /** Accessible name of the chevron while expanded. */
  collapseLabel?: string;
  ref?: Ref<HTMLDivElement>;
}

/** Rows rendered above and below the visible area. */
const OVERSCAN = 8;
/** Rows rendered while the tree has no measured height yet (or none at all). */
const UNMEASURED_ROWS = 100;
const TYPE_AHEAD_RESET_MS = 500;

const EMPTY: string[] = [];

function attrSelector(id: string): string {
  return `[data-tree-node-id="${id.replace(/["\\]/g, '\\$&')}"]`;
}

/**
 * A hierarchy with expandable nodes (iX ix-tree). One node is selected at a time. Keyboard as in
 * the WAI-ARIA tree pattern: arrows move and open/close, Home/End jump, Enter/Space select,
 * typing a name jumps to it, `*` opens all siblings. Only the rows in view are rendered, so
 * thousands of nodes stay fast: give the tree a height (it fills its parent).
 */
export function Tree<T = unknown>({
  items,
  model,
  root = 'root',
  getLabel,
  expandedIds,
  defaultExpandedIds,
  onExpandedChange,
  selectedId,
  defaultSelectedId = null,
  onSelectedChange,
  selectable = true,
  toggleOnItemClick = false,
  onNodeToggle,
  onNodeClick,
  renderItem,
  expandLabel,
  collapseLabel,
  className,
  onScroll,
  onFocus,
  ref,
  ...rest
}: TreeProps<T>) {
  const index = useMemo<Index<T>>(() => {
    if (model) return indexFromModel(model, root, getLabel ?? (defaultModelLabel as (item: TreeModelItem<T>) => string));
    return indexFromItems(items ?? []);
  }, [items, model, root, getLabel]);

  const [expanded, setExpanded] = useControllableState<string[]>(expandedIds, defaultExpandedIds ?? EMPTY, onExpandedChange);
  const expandedSet = useMemo(() => new Set(expanded), [expanded]);
  const [selected, setSelected] = useControllableState<string | null>(selectedId, defaultSelectedId, onSelectedChange);

  const rows = useMemo(() => flatten(index, expandedSet), [index, expandedSet]);
  const rowIndex = useMemo(() => new Map(rows.map((row, i) => [row.id, i])), [rows]);

  const [activeId, setActiveId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mergedRef = useMemo(() => mergeRefs(containerRef, ref), [ref]);
  const pendingFocus = useRef<string | null>(null);
  const typeAhead = useRef({ buffer: '', timer: 0 });
  const [rowHeight, setRowHeight] = useState(32);
  const [viewport, setViewport] = useState({ first: 0, height: -1 });

  // A new `expandedIds` from the app can hide the focused row without going through `toggle`:
  // move the tab stop, and the focus if the row had it, to its nearest ancestor still shown. This
  // runs while rendering, when the DOM still holds the old rows; once the row is removed the
  // browser has already dropped the focus to the page.
  if (activeId !== null && !rowIndex.has(activeId)) {
    let ancestor = index.entries.get(activeId)?.parentId ?? null;
    // Bounded, so repeated ids (which the docs rule out) can't loop forever.
    for (let steps = 0; ancestor !== null && !rowIndex.has(ancestor) && steps < index.entries.size; steps++) {
      ancestor = index.entries.get(ancestor)?.parentId ?? null;
    }
    if (ancestor !== null && rowIndex.has(ancestor)) {
      const element = containerRef.current?.querySelector(attrSelector(activeId));
      if (element && typeof document !== 'undefined' && element.contains(document.activeElement)) {
        pendingFocus.current = ancestor;
      }
      setActiveId(ancestor);
    }
  }

  // The roving tab stop: the last focused row, else the selected one, else the first (as iX).
  const tabStopId =
    (activeId !== null && rowIndex.has(activeId) && activeId) ||
    (selected !== null && rowIndex.has(selected) && selected) ||
    rows[0]?.id ||
    null;

  const toRenderNode = useCallback(
    (id: string): TreeRenderNode<T> => {
      const entry = index.entries.get(id)!;
      const row = rowIndex.get(id);
      let level = row !== undefined ? rows[row].level : 0;
      if (row === undefined) for (let p = entry.parentId; p !== null; p = index.entries.get(p)?.parentId ?? null) level++;
      return {
        id,
        label: entry.label,
        icon: entry.icon,
        data: entry.data,
        level,
        hasChildren: entry.hasChildren,
        disabled: entry.disabled,
      };
    },
    [index, rowIndex, rows],
  );

  const focusRow = (id: string) => {
    setActiveId(id);
    pendingFocus.current = id;
  };

  const isDescendant = (id: string, ancestor: string) => {
    for (let p = index.entries.get(id)?.parentId ?? null; p !== null; p = index.entries.get(p)?.parentId ?? null) {
      if (p === ancestor) return true;
    }
    return false;
  };

  const toggle = (id: string, open?: boolean) => {
    const entry = index.entries.get(id);
    if (!entry?.hasChildren || entry.disabled) return;
    const isOpen = expandedSet.has(id);
    const next = open ?? !isOpen;
    if (next === isOpen) return;
    setExpanded(next ? [...expanded, id] : expanded.filter((other) => other !== id));
    onNodeToggle?.(id, next, toRenderNode(id));
    // Closing a node that holds the focus moves the focus to that node, not to the page.
    if (!next && activeId !== null && isDescendant(activeId, id)) {
      setActiveId(id);
      if (containerRef.current?.contains(document.activeElement)) pendingFocus.current = id;
    }
  };

  const activate = (id: string) => {
    const entry = index.entries.get(id);
    if (!entry || entry.disabled) return;
    setActiveId(id);
    if (selectable && selected !== id) setSelected(id);
    if (toggleOnItemClick && entry.hasChildren) toggle(id);
    onNodeClick?.(id, toRenderNode(id));
  };

  // Measure the row height (32 px, 24 px in compact density) and the visible area.
  const measure = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const row = container.querySelector<HTMLElement>('[data-tree-node-id]');
    const height = row?.offsetHeight ?? 0;
    const unit = height > 0 ? height : rowHeight;
    if (height > 0 && height !== rowHeight) setRowHeight(height);
    const first = Math.floor(container.scrollTop / unit);
    const visible = container.clientHeight;
    setViewport((prev) => (prev.first === first && prev.height === visible ? prev : { first, height: visible }));
  }, [rowHeight]);

  useIsoLayoutEffect(() => {
    measure();
  }, [measure, rows.length]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(container);
    return () => observer.disconnect();
  }, [measure]);

  // Move the focus once the target row is rendered, and keep it in view.
  useIsoLayoutEffect(() => {
    const id = pendingFocus.current;
    const container = containerRef.current;
    if (id === null || !container) return;
    pendingFocus.current = null;
    const element = container.querySelector<HTMLElement>(attrSelector(id));
    element?.focus({ preventScroll: true });
    const position = rowIndex.get(id);
    if (position === undefined || container.clientHeight <= 0) return;
    const top = position * rowHeight;
    if (top < container.scrollTop) container.scrollTop = top;
    else if (top + rowHeight > container.scrollTop + container.clientHeight) {
      container.scrollTop = top + rowHeight - container.clientHeight;
    }
  });

  useEffect(() => () => window.clearTimeout(typeAhead.current.timer), []);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    const id = target.getAttribute('data-tree-node-id');
    // Only keys on a row itself: controls inside custom content keep theirs.
    if (id === null || !rowIndex.has(id) || event.altKey || event.ctrlKey || event.metaKey) return;
    const position = rowIndex.get(id)!;
    const row = rows[position];
    const entry = index.entries.get(id)!;
    let targetIndex = -1;
    switch (event.key) {
      case 'ArrowDown':
        targetIndex = Math.min(position + 1, rows.length - 1);
        break;
      case 'ArrowUp':
        targetIndex = Math.max(position - 1, 0);
        break;
      case 'Home':
        targetIndex = 0;
        break;
      case 'End':
        targetIndex = rows.length - 1;
        break;
      case 'ArrowRight':
        if (entry.hasChildren) {
          if (!expandedSet.has(id)) toggle(id, true);
          else if (rows[position + 1]?.level === row.level + 1) targetIndex = position + 1;
        }
        break;
      case 'ArrowLeft':
        if (entry.hasChildren && expandedSet.has(id)) toggle(id, false);
        else
          for (let i = position - 1; i >= 0; i--) {
            if (rows[i].level < row.level) {
              targetIndex = i;
              break;
            }
          }
        break;
      case '*': {
        // Open every sibling of the focused node (WAI-ARIA tree).
        const siblings = entry.parentId === null ? index.rootIds : (index.entries.get(entry.parentId)?.childIds ?? []);
        const toOpen = siblings.filter((sibling) => {
          const s = index.entries.get(sibling);
          return s?.hasChildren && !s.disabled && !expandedSet.has(sibling);
        });
        if (toOpen.length) {
          setExpanded([...expanded, ...toOpen]);
          for (const sibling of toOpen) onNodeToggle?.(sibling, true, toRenderNode(sibling));
        }
        break;
      }
      default: {
        if (event.key.length !== 1 || event.key === ' ') return;
        // Type-ahead: jump to the next row whose label starts with the typed text.
        const state = typeAhead.current;
        window.clearTimeout(state.timer);
        state.buffer += event.key.toLowerCase();
        state.timer = window.setTimeout(() => {
          state.buffer = '';
        }, TYPE_AHEAD_RESET_MS);
        const start = state.buffer.length === 1 ? position + 1 : position;
        for (let k = 0; k < rows.length; k++) {
          const candidate = rows[(start + k) % rows.length];
          if (index.entries.get(candidate.id)!.label.toLowerCase().startsWith(state.buffer)) {
            targetIndex = (start + k) % rows.length;
            break;
          }
        }
      }
    }
    event.preventDefault();
    event.stopPropagation();
    if (targetIndex >= 0 && rows[targetIndex] && rows[targetIndex].id !== id) focusRow(rows[targetIndex].id);
  };

  const handleFocus = (event: FocusEvent<HTMLDivElement>) => {
    onFocus?.(event);
    const id = (event.target as HTMLElement).closest('[data-tree-node-id]')?.getAttribute('data-tree-node-id');
    if (id && id !== activeId && rowIndex.has(id)) setActiveId(id);
  };

  // The window of rows to render, plus the tab stop so keyboard focus always has a target.
  const measured = viewport.height > 0;
  const start = measured ? Math.max(0, viewport.first - OVERSCAN) : 0;
  const end = measured
    ? Math.min(rows.length, viewport.first + Math.ceil(viewport.height / rowHeight) + 1 + OVERSCAN)
    : Math.min(rows.length, UNMEASURED_ROWS);
  const indices: number[] = [];
  for (let i = start; i < end; i++) indices.push(i);
  const stopIndex = tabStopId !== null ? rowIndex.get(tabStopId) : undefined;
  if (stopIndex !== undefined && (stopIndex < start || stopIndex >= end)) indices.push(stopIndex);

  return (
    <div
      ref={mergedRef}
      role="tree"
      aria-label={rest['aria-labelledby'] ? undefined : 'Tree'}
      className={cx(styles.tree, className)}
      onScroll={(event) => {
        onScroll?.(event);
        measure();
      }}
      onFocus={handleFocus}
      onKeyDown={handleKeyDown}
      {...rest}
    >
      <div
        className={styles.canvas}
        role="presentation"
        style={{ height: `calc(var(--ix-tree-item--height) * ${rows.length})` }}
      >
        {indices.map((i) => {
          const row = rows[i];
          const entry = index.entries.get(row.id)!;
          const isExpanded = entry.hasChildren && expandedSet.has(row.id);
          const isSelected = selected === row.id;
          const content = renderItem?.(toRenderNode(row.id), {
            expanded: isExpanded,
            selected: isSelected,
            disabled: entry.disabled,
          });
          return (
            <TreeItem
              key={row.id}
              data-tree-node-id={row.id}
              aria-level={row.level + 1}
              aria-setsize={row.setsize}
              aria-posinset={row.posinset}
              tabIndex={row.id === tabStopId ? 0 : -1}
              className={styles.row}
              style={{ top: `calc(var(--ix-tree-item--height) * ${i})` }}
              text={renderItem ? undefined : entry.label}
              icon={renderItem ? undefined : entry.icon}
              hasChildren={entry.hasChildren}
              expanded={isExpanded}
              selected={isSelected}
              disabled={entry.disabled}
              level={row.level}
              expandLabel={expandLabel}
              collapseLabel={collapseLabel}
              onToggle={() => {
                toggle(row.id);
                focusRow(row.id);
              }}
              onItemClick={() => activate(row.id)}
            >
              {content}
            </TreeItem>
          );
        })}
      </div>
    </div>
  );
}
