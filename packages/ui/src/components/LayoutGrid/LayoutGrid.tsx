import type { CSSProperties, HTMLAttributes, Ref } from 'react';
import { cx } from '../../utils/cx';
import styles from './LayoutGrid.module.css';

/** iX grid gaps in px. */
export type LayoutGridGap = '8' | '12' | '16' | '24' | 8 | 12 | 16 | 24;

export interface LayoutGridProps extends HTMLAttributes<HTMLDivElement> {
  /** Number of columns, 2 to 12 (iX `columns`). */
  columns?: number;
  /** Gutter between columns and rows, in px (iX `gap`). */
  gap?: LayoutGridGap;
  /** No padding at the grid's sides: the outer columns line up with the content around the grid. */
  noMargin?: boolean;
  ref?: Ref<HTMLDivElement>;
}

/**
 * The iX layout grid: Rows of Cols on 12 columns (or `columns`), with responsive column sizes.
 * Breakpoints (iX): sm up to 768 px, md 769 to 1280 px, lg above 1280 px.
 */
export function LayoutGrid({ columns = 12, gap = '24', noMargin = false, className, style, ref, ...rest }: LayoutGridProps) {
  const count = Number.isFinite(columns) && columns > 0 ? Math.round(columns) : 12;
  return (
    <div
      ref={ref}
      className={cx(styles.layoutGrid, noMargin && styles.noMargin, className)}
      style={
        {
          '--ix-layout-grid--columns': String(count),
          '--ix-layout-grid--gutter': `${gap}px`,
          ...style,
        } as CSSProperties
      }
      {...rest}
    />
  );
}

export interface RowProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>;
}

/** A row of the layout grid (iX row). Cols that don't fit wrap to the next line. */
export function Row({ className, ref, ...rest }: RowProps) {
  return <div ref={ref} className={cx(styles.row, className)} {...rest} />;
}

/** Columns to span (of the grid's `columns`), or `auto` to fit the content. */
export type ColSize = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | `${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12}` | 'auto';

export interface ColProps extends HTMLAttributes<HTMLDivElement> {
  /** Columns to span at every width. Without any size, the Cols of a row share it equally. */
  size?: ColSize;
  /** Columns to span on small screens (up to 768 px) only. */
  sizeSm?: ColSize;
  /** Columns to span on medium screens (769 to 1280 px) only. */
  sizeMd?: ColSize;
  /** Columns to span on large screens (above 1280 px) only. */
  sizeLg?: ColSize;
  ref?: Ref<HTMLDivElement>;
}

const BREAKPOINTS = [
  { prop: 'size', variable: '--ix-col--size', sized: 'size', auto: 'sizeAuto' },
  { prop: 'sizeSm', variable: '--ix-col--size-sm', sized: 'sizeSm', auto: 'sizeSmAuto' },
  { prop: 'sizeMd', variable: '--ix-col--size-md', sized: 'sizeMd', auto: 'sizeMdAuto' },
  { prop: 'sizeLg', variable: '--ix-col--size-lg', sized: 'sizeLg', auto: 'sizeLgAuto' },
] as const;

/**
 * A column of the layout grid (iX col), padded by half a gutter. iX semantics: `sizeSm`, `sizeMd`
 * and `sizeLg` each apply in their own range only; elsewhere `size` (or an equal share) applies.
 */
export function Col({ size, sizeSm, sizeMd, sizeLg, className, style, ref, ...rest }: ColProps) {
  const sizes = { size, sizeSm, sizeMd, sizeLg };
  const classes: string[] = [];
  const vars: Record<string, string> = {};
  for (const bp of BREAKPOINTS) {
    const value = sizes[bp.prop];
    if (value === undefined) continue;
    if (value === 'auto') {
      classes.push(styles[bp.auto]);
    } else {
      classes.push(styles[bp.sized]);
      vars[bp.variable] = String(value);
    }
  }
  return (
    <div
      ref={ref}
      className={cx(styles.col, ...classes, className)}
      style={{ ...vars, ...style } as CSSProperties}
      {...rest}
    />
  );
}
