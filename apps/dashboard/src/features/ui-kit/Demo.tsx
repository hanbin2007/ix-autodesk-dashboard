import type { ReactNode } from 'react';
import { Card, CardContent, CardHeader, cx } from '@ixa/ui';
import styles from './UiKitPage.module.css';

interface DemoProps {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
  /** No card around the examples: for components that are cards themselves (cards are never nested). */
  bare?: boolean;
}

/** One gallery entry: a component name, a line on when to use it, and live examples. */
export function Demo({ title, description, children, className, bare }: DemoProps) {
  if (bare) {
    return (
      <div className={cx(styles.bareDemo, className)}>
        <div className={styles.bareHeader}>
          <h3 className="typography-h4">{title}</h3>
          {description && <p className={styles.note}>{description}</p>}
        </div>
        {children}
      </div>
    );
  }
  return (
    <Card fill className={className}>
      <CardHeader title={title} subtitle={description} />
      <CardContent className={styles.demoBody}>{children}</CardContent>
    </Card>
  );
}

/** A labeled row of examples that wraps on narrow screens. */
export function DemoRow({ label, children, className }: { label?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cx(styles.demoRow, className)}>
      {label && <span className={styles.rowLabel}>{label}</span>}
      <div className={styles.row}>{children}</div>
    </div>
  );
}
