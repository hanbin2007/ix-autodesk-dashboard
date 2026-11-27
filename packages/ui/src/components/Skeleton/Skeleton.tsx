import type { CSSProperties, HTMLAttributes } from 'react';
import { cx } from '../../utils/cx';
import styles from './Skeleton.module.css';

export interface SkeletonProps extends HTMLAttributes<HTMLSpanElement> {
  width?: CSSProperties['width'];
  height?: CSSProperties['height'];
  shape?: 'text' | 'rect' | 'circle';
}

/**
 * A placeholder for content that is loading for the first time. On a refetch, keep the old
 * content at reduced opacity instead (no skeleton flash).
 */
export function Skeleton({ width, height, shape = 'text', className, style, ...rest }: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={cx(styles.skeleton, styles[shape], className)}
      style={{ width, height, ...style }}
      {...rest}
    />
  );
}
