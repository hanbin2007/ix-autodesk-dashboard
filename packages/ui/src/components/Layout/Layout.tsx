import type { CSSProperties, HTMLAttributes } from 'react';
import { cx } from '../../utils/cx';
import styles from './Layout.module.css';

/** Spacing steps from the design system (`si-sys-sizing-spacing-*`): 40 = 8px, 60 = 16px, 80 = 24px. */
export type SpaceStep = 0 | 10 | 20 | 30 | 40 | 50 | 60 | 70 | 80 | 90 | 100 | 110 | 120;

const space = (axis: 'x' | 'y', step: SpaceStep) =>
  step === 0 ? '0px' : `var(--si-sys-sizing-spacing-${axis}-${step})`;

export interface StackProps extends HTMLAttributes<HTMLDivElement> {
  direction?: 'column' | 'row';
  gap?: SpaceStep;
  align?: CSSProperties['alignItems'];
  justify?: CSSProperties['justifyContent'];
  wrap?: boolean;
  as?: 'div' | 'section' | 'ul' | 'ol' | 'header' | 'footer' | 'nav';
}

/** Lays children out in a row or column with a token gap. */
export function Stack({
  direction = 'column',
  gap = 40,
  align,
  justify,
  wrap,
  as = 'div',
  className,
  style,
  ...rest
}: StackProps) {
  const Component = as as 'div';
  return (
    <Component
      className={cx(styles.stack, className)}
      style={{
        flexDirection: direction,
        gap: space(direction === 'row' ? 'x' : 'y', gap),
        alignItems: align,
        justifyContent: justify,
        flexWrap: wrap ? 'wrap' : undefined,
        ...style,
      }}
      {...rest}
    />
  );
}

export interface GridProps extends HTMLAttributes<HTMLDivElement> {
  /** A fixed column count, or per breakpoint: { base: 1, md: 2, xl: 4 }. */
  columns?: number | Partial<Record<'base' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl', number>>;
  /** Instead of `columns`: as many columns as fit, each at least this wide. */
  minColumnWidth?: number | string;
  gap?: SpaceStep;
  as?: 'div' | 'section' | 'ul';
}

/** A responsive grid. Breakpoints: sm 576, md 768, lg 992, xl 1200, xxl 1400 px. */
export function Grid({ columns = 1, minColumnWidth, gap = 60, as = 'div', className, style, ...rest }: GridProps) {
  const Component = as as 'div';
  const vars: Record<string, string> = {
    '--_gap-x': space('x', gap),
    '--_gap-y': space('y', gap),
  };
  if (minColumnWidth !== undefined) {
    const min = typeof minColumnWidth === 'number' ? `${minColumnWidth}px` : minColumnWidth;
    vars['--_template'] = `repeat(auto-fill, minmax(min(${min}, 100%), 1fr))`;
  } else {
    const map = typeof columns === 'number' ? { base: columns } : columns;
    let last = map.base ?? 1;
    for (const bp of ['base', 'sm', 'md', 'lg', 'xl', 'xxl'] as const) {
      last = map[bp] ?? last;
      vars[`--_cols-${bp}`] = String(last);
    }
  }
  return (
    <Component
      className={cx(styles.grid, minColumnWidth !== undefined ? styles.auto : styles.responsive, className)}
      style={{ ...vars, ...style } as CSSProperties}
      {...rest}
    />
  );
}

export interface GridItemProps extends HTMLAttributes<HTMLDivElement> {
  /** Columns to span, per breakpoint like Grid's `columns`. Keep it at or below that breakpoint's column count. */
  span?: number | Partial<Record<'base' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl', number>>;
}

export function GridItem({ span = 1, className, style, ...rest }: GridItemProps) {
  const map = typeof span === 'number' ? { base: span } : span;
  const vars: Record<string, string> = {};
  let last = map.base ?? 1;
  for (const bp of ['base', 'sm', 'md', 'lg', 'xl', 'xxl'] as const) {
    last = map[bp] ?? last;
    vars[`--_span-${bp}`] = String(last);
  }
  return <div className={cx(styles.item, className)} style={{ ...vars, ...style } as CSSProperties} {...rest} />;
}

export interface DividerProps extends HTMLAttributes<HTMLHRElement> {
  orientation?: 'horizontal' | 'vertical';
}

/** A divider line in border-4 with the iX 4px spacing, for separating content on one surface (iX divider). */
export function Divider({ orientation = 'horizontal', className, ...rest }: DividerProps) {
  return (
    <hr
      aria-orientation={orientation}
      className={cx(styles.divider, orientation === 'vertical' && styles.vertical, className)}
      {...rest}
    />
  );
}

/** Hides content visually but keeps it for screen readers. */
export function VisuallyHidden({ className, ...rest }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cx('ixa-visually-hidden', className)} {...rest} />;
}
