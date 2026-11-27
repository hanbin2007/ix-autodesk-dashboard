import type { HTMLAttributes, ReactNode } from 'react';
import { Breadcrumb } from '../components/Breadcrumb/Breadcrumb';
import type { BreadcrumbItem } from '../components/Breadcrumb/Breadcrumb';
import { IconButton } from '../components/IconButton/IconButton';
import { cx } from '../utils/cx';
import styles from './PageHeader.module.css';

export interface PageHeaderProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** iX `header-title`. Rendered as the page's one h1 (see `titleAs`). */
  title: ReactNode;
  /** iX `header-subtitle`. */
  subtitle?: ReactNode;
  breadcrumb?: BreadcrumbItem[];
  /** Page-level buttons, right-aligned (iX default slot). One primary at most. */
  actions?: ReactNode;
  /** Small status next to the title, e.g. a badge or "Live" (iX `header` slot). */
  status?: ReactNode;
  /** iX `variant`: primary for a page (h3 type), secondary for a sub-view (h4 type). */
  variant?: 'primary' | 'secondary';
  /** iX `has-back-button` + `backButtonClick`: shows an arrow-left button before the title. */
  onBack?: () => void;
  /** Accessible name of the back button. */
  backLabel?: string;
  /** iX `text-overflow`: wrap long titles (default) or cut them with an ellipsis. */
  textOverflow?: 'wrap' | 'ellipsis';
  /** Heading element of the title. Keep h1 for the page title. */
  titleAs?: 'h1' | 'h2' | 'h3';
}

/** iX ix-content-header: the title block at the top of a page. */
export function PageHeader({
  title,
  subtitle,
  breadcrumb,
  actions,
  status,
  variant = 'primary',
  onBack,
  backLabel = 'Back',
  textOverflow = 'wrap',
  titleAs: Title = 'h1',
  className,
  ...rest
}: PageHeaderProps) {
  const truncate = textOverflow === 'ellipsis';
  return (
    <div className={cx(styles.header, variant === 'secondary' && styles.secondary, className)} {...rest}>
      {breadcrumb && breadcrumb.length > 0 && <Breadcrumb items={breadcrumb} className={styles.breadcrumb} />}
      {onBack && <IconButton icon="arrow-left" label={backLabel} variant="tertiary" className={styles.backButton} onClick={onBack} />}
      <div className={styles.titleGroup}>
        <div className={styles.titleRow}>
          <Title className={cx(styles.title, truncate && styles.truncate)}>{title}</Title>
          {status && <div className={styles.headerSlot}>{status}</div>}
        </div>
        {subtitle && <p className={cx(styles.subtitle, truncate && styles.truncate)}>{subtitle}</p>}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </div>
  );
}

export interface FilterBarProps extends HTMLAttributes<HTMLDivElement> {
  /** Controls on the right (export, view switch). */
  actions?: ReactNode;
}

/**
 * One row of filters above the content they scope, left-aligned; date range first.
 * Every chart, stat and table below re-renders against the same slice.
 */
export function FilterBar({ actions, children, className, ...rest }: FilterBarProps) {
  return (
    <div role="search" className={cx(styles.filterBar, className)} {...rest}>
      <div className={styles.filters}>{children}</div>
      {actions && <div className={styles.filterActions}>{actions}</div>}
    </div>
  );
}

export interface SectionProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}

/** A titled band of content on a page: an h2 in iX's h4 type, as in the iX reference dashboard. */
export function Section({ title, description, actions, children, className, ...rest }: SectionProps) {
  return (
    <section className={cx(styles.section, className)} {...rest}>
      {(title || description || actions) && (
        <div className={styles.sectionHeader}>
          <div className={styles.sectionTitles}>
            {title && <h2 className={styles.sectionTitle}>{title}</h2>}
            {description && <p className={styles.sectionDescription}>{description}</p>}
          </div>
          {actions && <div className={styles.actions}>{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
