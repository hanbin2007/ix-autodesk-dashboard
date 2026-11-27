import type { CSSProperties, HTMLAttributes, Ref } from 'react';
import { cx } from '../../utils/cx';
import { useMediaQuery } from '../../utils/hooks';
import styles from './CssGrid.module.css';

/** Rows of area names, e.g. [['header', 'header'], ['chart', 'alarms']]. */
export type CssGridTemplate = string[][];

/** Breakpoints of the iX css grid: sm up to 576 px, md up to 768 px, lg up to 992 px and wider. */
export type CssGridBreakpoint = 'sm' | 'md' | 'lg';

export interface CssGridProps extends HTMLAttributes<HTMLDivElement> {
  /**
   * Area templates per breakpoint. A breakpoint without a template uses the next larger one; `lg`
   * also applies above 992 px.
   */
  templates?: Partial<Record<CssGridBreakpoint, CssGridTemplate>>;
  ref?: Ref<HTMLDivElement>;
}

const ORDER: CssGridBreakpoint[] = ['sm', 'md', 'lg'];

/** The template for a breakpoint, falling back to the next larger breakpoint that has one. */
export function cssGridTemplate(
  templates: Partial<Record<CssGridBreakpoint, CssGridTemplate>> | undefined,
  breakpoint: CssGridBreakpoint,
): CssGridTemplate | undefined {
  if (!templates) return undefined;
  for (const bp of ORDER.slice(ORDER.indexOf(breakpoint))) {
    if (templates[bp]) return templates[bp];
  }
  return undefined;
}

/**
 * A CSS grid with named areas that change per breakpoint (iX css grid, internal in iX). Place
 * CssGridItems in it by `itemName`. Gaps are 24 px.
 */
export function CssGrid({ templates, className, style, ref, ...rest }: CssGridProps) {
  const sm = useMediaQuery('only screen and (max-width: 576px)');
  const md = useMediaQuery('only screen and (max-width: 768px)');
  const breakpoint: CssGridBreakpoint = sm ? 'sm' : md ? 'md' : 'lg';
  const template = cssGridTemplate(templates, breakpoint);
  const areas =
    template && template.length > 0 ? template.map((row) => `"${row.join(' ')}"`).join(' ') : undefined;
  return (
    <div
      ref={ref}
      className={cx(styles.cssGrid, className)}
      style={{ gridTemplateAreas: areas, ...style } as CSSProperties}
      {...rest}
    />
  );
}

export interface CssGridItemProps extends HTMLAttributes<HTMLDivElement> {
  /** The grid area this item fills (a name used in CssGrid's templates). */
  itemName: string;
  ref?: Ref<HTMLDivElement>;
}

/** An area of a CssGrid (iX css grid item). Its child fills the area. */
export function CssGridItem({ itemName, className, style, ref, ...rest }: CssGridItemProps) {
  return (
    <div ref={ref} className={cx(styles.cssGridItem, className)} style={{ gridArea: itemName, ...style }} {...rest} />
  );
}
