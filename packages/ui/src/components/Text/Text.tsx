import type { ComponentPropsWithoutRef, ElementType, ReactNode } from 'react';
import type { TypographyStyle } from '../../tokens/tokens';
import { cx } from '../../utils/cx';
import styles from './Text.module.css';

export type TextTone =
  | 'primary'
  | 'secondary'
  | 'disabled'
  | 'accent'
  | 'success'
  | 'information'
  | 'caution'
  | 'warning'
  | 'danger'
  | 'critical'
  | 'inverse'
  | 'on-accent'
  | 'on-caution'
  | 'on-critical'
  | 'on-danger'
  | 'on-information'
  | 'on-neutral'
  | 'on-success'
  | 'on-warning'
  | 'inherit';

type TextOwnProps<E extends ElementType> = {
  as?: E;
  /** A typography style from the design system (`body`, `h2`, `display-lg`, `code-sm`, …). */
  variant?: TypographyStyle;
  tone?: TextTone;
  /** Cut off with an ellipsis on one line. */
  truncate?: boolean;
  /** Align digits in columns. Use for tables and axis labels, not for big standalone numbers. */
  tabular?: boolean;
  /** iX `bold`: the style at bold weight (700). */
  bold?: boolean;
  /** iX `text-decoration`. */
  textDecoration?: 'none' | 'underline' | 'line-through';
  children?: ReactNode;
};

export type TextProps<E extends ElementType = 'span'> = TextOwnProps<E> &
  Omit<ComponentPropsWithoutRef<E>, keyof TextOwnProps<E>>;

const defaultElement: Partial<Record<TypographyStyle, ElementType>> = {
  h1: 'h1',
  h2: 'h2',
  h3: 'h3',
  h4: 'h4',
  h5: 'h5',
  'h5-bold': 'h5',
  h6: 'h6',
  'body-paragraph': 'p',
  'body-paragraph-sbold': 'p',
  code: 'code',
  'code-sm': 'code',
  'code-lg': 'code',
};

/**
 * Text in one of the design system's type styles (iX typography: `format` = `variant`,
 * `text-color` = `tone`, plus `bold` and `textDecoration`). `h1` once per page; `display*` only for
 * metrics and big numbers, never headings.
 */
export function Text<E extends ElementType = 'span'>({
  as,
  variant = 'body',
  tone = 'primary',
  truncate,
  tabular,
  bold,
  textDecoration,
  className,
  children,
  ...rest
}: TextProps<E>) {
  const Component: ElementType = as ?? defaultElement[variant] ?? 'span';
  return (
    <Component
      className={cx(
        `typography-${variant}`,
        styles.text,
        styles[tone],
        truncate && styles.truncate,
        tabular && 'ixa-tabular-nums',
        bold && styles.bold,
        textDecoration && styles[`decoration-${textDecoration}`],
        className,
      )}
      {...rest}
    >
      {children}
    </Component>
  );
}
