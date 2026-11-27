import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { useControllableState } from '../../utils/hooks';
import { Checkbox } from '../Checkbox/Checkbox';
import { Icon } from '../Icon/Icon';
import { Pagination } from '../Pagination/Pagination';
import { Skeleton } from '../Skeleton/Skeleton';
import styles from './Table.module.css';

export type SortDirection = 'asc' | 'desc';
export interface SortState {
  key: string;
  direction: SortDirection;
}

type SortValue = string | number | boolean | Date | null | undefined;

export interface TableColumn<T> {
  key: string;
  header: ReactNode;
  /** Cell content. Defaults to row[key]. */
  render?: (row: T) => ReactNode;
  /** Value to sort by. Giving it (or `sortable`) makes the column sortable. */
  sortValue?: (row: T) => SortValue;
  sortable?: boolean;
  /** Right-aligned tabular figures for numbers. */
  numeric?: boolean;
  align?: 'start' | 'center' | 'end';
  width?: CSSProperties['width'];
  minWidth?: CSSProperties['minWidth'];
  /** Hide the column below this breakpoint. */
  hideBelow?: 'md' | 'lg' | 'xl';
}

export interface TableProps<T> {
  columns: TableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Accessible caption (visually hidden). */
  caption: string;
  sort?: SortState | null;
  defaultSort?: SortState | null;
  onSortChange?: (sort: SortState | null) => void;
  /** Adds a checkbox column. */
  selectable?: boolean;
  selectedKeys?: string[];
  onSelectionChange?: (keys: string[]) => void;
  /** Makes rows activatable (click or Enter). */
  onRowClick?: (row: T) => void;
  /** Highlights the row whose details are open. */
  activeRowKey?: string | null;
  /** Shown when there are no rows. */
  emptyState?: ReactNode;
  /** Loading: dims the current rows (refetch) or shows placeholder rows (first load). */
  loading?: boolean;
  /** Paginate on the client after sorting. */
  pageSize?: number;
  pageSizeOptions?: number[];
  density?: 'default' | 'compact';
  /** iX `ix-table-striped`: odd rows on background-1, even rows on background-0. */
  striped?: boolean;
  stickyHeader?: boolean;
  maxHeight?: CSSProperties['maxHeight'];
  className?: string;
}

function compare(a: SortValue, b: SortValue): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  if (a instanceof Date || b instanceof Date) return +a - +b;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b);
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
}

/** Sorts rows the way the table does (empty values last). Exported for server-side style use. */
export function sortRows<T>(rows: T[], columns: TableColumn<T>[], sort: SortState | null | undefined): T[] {
  if (!sort) return rows;
  const column = columns.find((c) => c.key === sort.key);
  if (!column) return rows;
  const value = column.sortValue ?? ((row: T) => (row as Record<string, unknown>)[column.key] as SortValue);
  const factor = sort.direction === 'asc' ? 1 : -1;
  return rows
    .map((row, index) => ({ row, index, v: value(row) }))
    .sort((x, y) => {
      if (x.v == null || y.v == null) return compare(x.v, y.v) || x.index - y.index;
      return compare(x.v, y.v) * factor || x.index - y.index;
    })
    .map((x) => x.row);
}

/**
 * A data table: sortable columns, row selection, row activation, client pagination, empty and
 * loading states. Tables have square corners and sit flat on their surface.
 */
export function Table<T>({
  columns,
  rows,
  rowKey,
  caption,
  sort,
  defaultSort = null,
  onSortChange,
  selectable,
  selectedKeys,
  onSelectionChange,
  onRowClick,
  activeRowKey,
  emptyState,
  loading,
  pageSize,
  pageSizeOptions,
  density = 'default',
  striped,
  stickyHeader,
  maxHeight,
  className,
}: TableProps<T>) {
  const [sortState, setSort] = useControllableState<SortState | null>(sort, defaultSort, onSortChange);
  const [selection, setSelection] = useControllableState<string[]>(selectedKeys, [], onSelectionChange);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(pageSize ?? 0);
  useEffect(() => {
    setSize(pageSize ?? 0);
    setPage(1);
  }, [pageSize]);

  const sorted = useMemo(() => sortRows(rows, columns, sortState), [rows, columns, sortState]);
  const pageCount = size ? Math.max(1, Math.ceil(sorted.length / size)) : 1;
  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);
  const visible = size ? sorted.slice((page - 1) * size, page * size) : sorted;

  const selected = new Set(selection);
  // "Select all" works on the rows on screen (the current page), like most data tables.
  const allKeys = visible.map(rowKey);
  const selectedCount = allKeys.filter((k) => selected.has(k)).length;

  const toggleSort = (column: TableColumn<T>) => {
    const current = sortState?.key === column.key ? sortState.direction : null;
    const next: SortState | null =
      current === null
        ? { key: column.key, direction: column.numeric ? 'desc' : 'asc' }
        : current === (column.numeric ? 'desc' : 'asc')
          ? { key: column.key, direction: column.numeric ? 'asc' : 'desc' }
          : null;
    setSort(next);
    setPage(1);
  };

  const toggleRow = (key: string) =>
    setSelection(selected.has(key) ? selection.filter((k) => k !== key) : [...selection, key]);

  const onRowKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, row: T) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onRowClick?.(row);
    }
  };

  const showSkeleton = loading && rows.length === 0;
  const colCount = columns.length + (selectable ? 1 : 0);

  return (
    <div className={cx(styles.root, className)}>
      <div className={cx(styles.scroll, stickyHeader && styles.sticky)} style={{ maxHeight }}>
        <table
          className={cx(styles.table, styles[density], striped && styles.striped, loading && rows.length > 0 && styles.refreshing)}
          aria-busy={loading || undefined}
        >
          <caption className="ixa-visually-hidden">{caption}</caption>
          <thead>
            <tr>
              {selectable && (
                <th scope="col" className={styles.selectCell}>
                  <Checkbox
                    aria-label={selectedCount === allKeys.length ? 'Deselect all rows' : 'Select all rows'}
                    checked={allKeys.length > 0 && selectedCount === allKeys.length}
                    indeterminate={selectedCount > 0 && selectedCount < allKeys.length}
                    disabled={allKeys.length === 0}
                    onChange={() =>
                      setSelection(
                        selectedCount === allKeys.length
                          ? selection.filter((k) => !allKeys.includes(k))
                          : [...new Set([...selection, ...allKeys])],
                      )
                    }
                  />
                </th>
              )}
              {columns.map((column) => {
                const sortable = column.sortable || column.sortValue;
                const direction = sortState?.key === column.key ? sortState.direction : null;
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={direction ? (direction === 'asc' ? 'ascending' : 'descending') : undefined}
                    className={cx(
                      styles.th,
                      (column.numeric || column.align === 'end') && styles.end,
                      column.align === 'center' && styles.center,
                      column.hideBelow && styles[`hide-${column.hideBelow}`],
                    )}
                    style={{ width: column.width, minWidth: column.minWidth }}
                  >
                    {sortable ? (
                      <button type="button" className={styles.sortButton} onClick={() => toggleSort(column)}>
                        <span>{column.header}</span>
                        <Icon
                          name={direction === 'asc' ? 'sort-ascending' : direction === 'desc' ? 'sort-descending' : 'sort'}
                          size="sm"
                          className={cx(styles.sortIcon, direction && styles.sortActive)}
                        />
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {showSkeleton &&
              Array.from({ length: Math.min(size || 5, 8) }, (_, i) => (
                <tr key={`skeleton-${i}`} className={styles.row}>
                  {Array.from({ length: colCount }, (__, j) => (
                    <td key={j} className={styles.td}>
                      <Skeleton width={j === 0 ? '70%' : '50%'} />
                    </td>
                  ))}
                </tr>
              ))}
            {!showSkeleton && visible.length === 0 && (
              <tr>
                <td colSpan={colCount} className={styles.emptyCell}>
                  {emptyState ?? 'No data'}
                </td>
              </tr>
            )}
            {visible.map((row) => {
              const key = rowKey(row);
              const isSelected = selected.has(key);
              return (
                <tr
                  key={key}
                  className={cx(
                    styles.row,
                    onRowClick && styles.clickable,
                    isSelected && styles.selected,
                    activeRowKey === key && styles.active,
                  )}
                  tabIndex={onRowClick ? 0 : undefined}
                  aria-selected={selectable ? isSelected : undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={onRowClick ? (event) => onRowKeyDown(event, row) : undefined}
                >
                  {selectable && (
                    <td className={styles.selectCell} onClick={(event) => event.stopPropagation()}>
                      <Checkbox aria-label={`Select row ${key}`} checked={isSelected} onChange={() => toggleRow(key)} />
                    </td>
                  )}
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={cx(
                        styles.td,
                        column.numeric && styles.numeric,
                        (column.numeric || column.align === 'end') && styles.end,
                        column.align === 'center' && styles.center,
                        column.hideBelow && styles[`hide-${column.hideBelow}`],
                      )}
                    >
                      {column.render
                        ? column.render(row)
                        : String((row as Record<string, unknown>)[column.key] ?? '')}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {size > 0 && sorted.length > 0 && (
        <Pagination
          className={styles.pagination}
          page={Math.min(page, pageCount)}
          pageSize={size}
          totalItems={sorted.length}
          onPageChange={setPage}
          pageSizeOptions={pageSizeOptions}
          onPageSizeChange={(n) => {
            setSize(n);
            setPage(1);
          }}
        />
      )}
    </div>
  );
}
