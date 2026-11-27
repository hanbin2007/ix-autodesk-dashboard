import { useEffect, useState } from 'react';
import { cx } from '../../utils/cx';
import { formatNumber } from '../../utils/format';
import { Icon } from '../Icon/Icon';
import { Input } from '../Input/Input';
import { Select } from '../Select/Select';
import styles from './Pagination.module.css';

export interface PaginationProps {
  /** 1-based. */
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  pageSizeOptions?: number[];
  onPageSizeChange?: (pageSize: number) => void;
  /** iX `advanced`: "Page [number] of N" with a number field instead of page buttons. */
  advanced?: boolean;
  /** iX `max-count-pages`: how many page buttons (incl. the "…" jumps) show at most. Default 7. */
  maxCountPages?: number;
  /** Show "1–10 of 1,237" before the controls (not in iX). Default true. */
  showRange?: boolean;
  /** Visible label before the page size menu (iX `i18n-items`). */
  itemsLabel?: string;
  className?: string;
}

export type PageItem =
  | { type: 'page'; page: number }
  | { type: 'gap'; direction: 'back' | 'forward'; target: number };

/**
 * The iX page buttons: always `maxCountPages` slots once there are more pages, the first and last
 * page kept, and "…" buttons that jump. Pages are 1-based.
 */
export function pageItems(page: number, pageCount: number, maxCountPages = 7): PageItem[] {
  const count = Math.max(0, pageCount);
  const max = Math.max(5, maxCountPages);
  const selected = Math.min(Math.max(page, 1), Math.max(count, 1)) - 1;
  const pagesBeforeOverflow = Math.floor(max / 2);
  const hasOverflow = count > max;
  const hasOverflowStart = hasOverflow && selected > pagesBeforeOverflow;
  const hasOverflowEnd = hasOverflow && selected < count - pagesBeforeOverflow - 1;
  const around = Math.floor((max - 4) / 2);
  const jump = Math.max(0, 2 * around + 1);
  const clamp = (index: number) => Math.min(Math.max(index, 0), count - 1) + 1;
  const items: PageItem[] = [];
  let start = 0;
  let end = Math.min(count, max);

  if (hasOverflowStart) {
    items.push({ type: 'page', page: 1 });
    items.push({ type: 'gap', direction: 'back', target: clamp(hasOverflowEnd ? selected - jump : count - max) });
    start = count - max + 2;
    if (!hasOverflowEnd) end = count;
  }
  if (hasOverflowEnd) {
    if (hasOverflowStart) {
      start = selected - around;
      end = selected + around + 1;
    } else {
      end = max - 2;
    }
  }
  for (let i = start; i < end; i++) items.push({ type: 'page', page: i + 1 });
  if (hasOverflowEnd) {
    items.push({ type: 'gap', direction: 'forward', target: clamp(hasOverflowStart ? selected + jump : max - 1) });
    items.push({ type: 'page', page: count });
  }
  return items;
}

/** Page numbers with gaps, the iX way: 1 … 5 6 7 … 12 */
export function pageList(page: number, pageCount: number, maxCountPages = 7): Array<number | 'gap'> {
  return pageItems(page, pageCount, maxCountPages).map((item) => (item.type === 'page' ? item.page : 'gap'));
}

/** Moves between pages of a long list, and optionally sets the page size (iX pagination). */
export function Pagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
  pageSizeOptions,
  onPageSizeChange,
  advanced,
  maxCountPages = 7,
  showRange = true,
  itemsLabel = 'Rows per page',
  className,
}: PaginationProps) {
  const pageCount = Math.max(1, Math.ceil(totalItems / Math.max(1, pageSize)));
  const first = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(totalItems, page * pageSize);
  const [draft, setDraft] = useState(String(page));
  useEffect(() => setDraft(String(page)), [page]);

  const go = (next: number) => {
    const target = Math.min(Math.max(1, next), pageCount);
    if (target !== page) onPageChange(target);
  };
  const commitDraft = () => {
    const parsed = Number.parseInt(draft, 10);
    if (Number.isNaN(parsed)) setDraft(String(page));
    else {
      go(parsed);
      setDraft(String(Math.min(Math.max(1, parsed), pageCount)));
    }
  };

  return (
    <nav aria-label="Pagination" className={cx(styles.pagination, className)}>
      {showRange && (
        <span className={styles.range}>
          {formatNumber(first)}–{formatNumber(last)} of {formatNumber(totalItems)}
        </span>
      )}
      <span className={styles.controls}>
        <button
          type="button"
          className={cx(styles.button, styles.arrow)}
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => go(page - 1)}
        >
          <Icon name="chevron-left-small" size="md" />
        </button>
        {advanced ? (
          <span className={styles.advanced}>
            <span>Page</span>
            <span className={styles.pageSelection}>
              <Input
                aria-label="Page number"
                type="number"
                size="sm"
                min={1}
                max={pageCount}
                value={draft}
                inputClassName={styles.pageInput}
                onChange={(event) => setDraft(event.target.value)}
                onBlur={commitDraft}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') commitDraft();
                }}
              />
            </span>
            <span className={styles.total}>of {formatNumber(pageCount)}</span>
          </span>
        ) : (
          <span className={styles.pages}>
            {pageItems(page, pageCount, maxCountPages).map((item, i) =>
              item.type === 'gap' ? (
                <button
                  key={`gap-${i}`}
                  type="button"
                  className={styles.button}
                  aria-label={`${item.direction === 'back' ? 'Back' : 'Forward'} to page ${item.target}`}
                  onClick={() => go(item.target)}
                >
                  …
                </button>
              ) : (
                <button
                  key={item.page}
                  type="button"
                  className={cx(styles.button, item.page === page && styles.current)}
                  aria-current={item.page === page ? 'page' : undefined}
                  aria-label={`Page ${item.page}`}
                  onClick={() => go(item.page)}
                >
                  {item.page}
                </button>
              ),
            )}
          </span>
        )}
        <button
          type="button"
          className={cx(styles.button, styles.arrow)}
          aria-label="Next page"
          disabled={page >= pageCount}
          onClick={() => go(page + 1)}
        >
          <Icon name="chevron-right-small" size="md" />
        </button>
      </span>
      {pageSizeOptions && onPageSizeChange && (
        <span className={styles.itemCount}>
          <span aria-hidden="true">{itemsLabel}</span>
          <Select
            aria-label={itemsLabel}
            size="sm"
            width={72}
            value={String(pageSize)}
            options={pageSizeOptions.map((n) => ({ value: String(n), label: String(n) }))}
            onChange={(v) => v && onPageSizeChange(Number(v))}
          />
        </span>
      )}
    </nav>
  );
}
