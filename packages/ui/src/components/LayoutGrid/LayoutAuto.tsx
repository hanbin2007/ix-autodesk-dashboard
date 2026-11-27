import { useMemo, useRef } from 'react';
import type { HTMLAttributes, Ref } from 'react';
import { cx } from '../../utils/cx';
import { mergeRefs, useIsoLayoutEffect } from '../../utils/hooks';
import styles from './LayoutAuto.module.css';

/** From this viewport width (any CSS length, e.g. '48em'), use this many columns. */
export interface LayoutAutoBreakpoint {
  minWidth: string;
  columns: number;
}

export interface LayoutAutoProps extends HTMLAttributes<HTMLDivElement> {
  /**
   * Columns per viewport width; the last entry whose `minWidth` matches wins (iX `layout`).
   * Default: 1 column, 2 from 48em (768 px).
   */
  layout?: LayoutAutoBreakpoint[];
  ref?: Ref<HTMLDivElement>;
}

const DEFAULT_LAYOUT: LayoutAutoBreakpoint[] = [
  { minWidth: '0', columns: 1 },
  { minWidth: '48em', columns: 2 },
];

function parseColspan(value: string | null): number {
  const parsed = value ? Number.parseInt(value, 10) : Number.NaN;
  return Number.isNaN(parsed) ? 1 : Math.max(parsed, 1);
}

/**
 * Lays its children out in equal columns, e.g. the fields of a form (iX layout auto). A child spans
 * several columns with `data-colspan="2"`. Children get their width set directly, so don't give
 * them a width of their own.
 */
export function LayoutAuto({ layout = DEFAULT_LAYOUT, className, ref, ...rest }: LayoutAutoProps) {
  const innerRef = useRef<HTMLDivElement>(null);
  const refs = useMemo(() => mergeRefs(innerRef, ref), [ref]);
  // A new array with the same entries on every render must not re-run the effect.
  const layoutKey = JSON.stringify(layout);

  useIsoLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    const entries: LayoutAutoBreakpoint[] = JSON.parse(layoutKey);
    const queries = entries.map((entry) => ({
      list: window.matchMedia(`(min-width: ${entry.minWidth})`),
      columns: entry.columns,
    }));

    const apply = () => {
      let columns = 1;
      for (const query of queries) if (query.list.matches) columns = query.columns;
      columns = Number.isFinite(columns) && columns >= 1 ? Math.floor(columns) : 1;
      for (const child of Array.from(el.children)) {
        if (!(child instanceof HTMLElement)) continue;
        const ratio = Math.min(parseColspan(child.getAttribute('data-colspan')), columns) / columns;
        child.style.width = `calc(${ratio * 99.9}% - ${1 - ratio} * var(--ix-layout-grid--gap))`;
      }
    };

    apply();
    for (const query of queries) query.list.addEventListener('change', apply);
    // Children added, removed or given a new data-colspan.
    const observer = new MutationObserver(apply);
    observer.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-colspan'] });
    return () => {
      for (const query of queries) query.list.removeEventListener('change', apply);
      observer.disconnect();
    };
  }, [layoutKey]);

  return <div ref={refs} className={cx(styles.layoutAuto, className)} {...rest} />;
}
