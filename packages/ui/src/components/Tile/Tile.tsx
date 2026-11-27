import type { HTMLAttributes, ReactNode, Ref } from 'react';
import { cx } from '../../utils/cx';
import styles from './Tile.module.css';

/** iX tile sizes: small 40 px, medium 80 px (default), big 160 px high. `large` is an alias of `big`. */
export type TileSize = 'small' | 'medium' | 'big' | 'large';

export interface TileProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Height: small 40 px, medium 80 px (iX default), big 160 px. */
  size?: TileSize;
  /** Header row, body-lg-sbold (iX `header` slot). */
  header?: ReactNode;
  /** Line under the header in secondary text (iX `subheader` slot). */
  subheader?: ReactNode;
  /** Footer row behind a 1 px line (iX `footer` slot). */
  footer?: ReactNode;
  /** Stretch to the grid cell instead of iX's fixed 200 px width and size height. */
  fill?: boolean;
  /** The tile's main content, usually one value. */
  children?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

const has = (node: ReactNode) => node !== undefined && node !== null && node !== false && node !== '';

/** A compact box for one value (iX ix-tile): header, subheader, content and footer on background-1. */
export function Tile({ size = 'medium', header, subheader, footer, fill, children, className, ref, ...rest }: TileProps) {
  const sizeClass = size === 'large' ? 'big' : size;
  return (
    <div ref={ref} className={cx(styles.tile, styles[sizeClass], fill && styles.fill, className)} {...rest}>
      <div className={cx(styles.header, has(header) && styles.hasContent)}>{header}</div>
      <div className={styles.subheader}>{subheader}</div>
      <div className={styles.content}>{children}</div>
      <div className={cx(styles.footer, has(footer) && styles.hasContent)}>{footer}</div>
    </div>
  );
}
