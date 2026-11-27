import { useId } from 'react';
import type { ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { useControllableState } from '../../utils/hooks';
import type { CardVariant } from '../Card/Card';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import styles from './Blind.module.css';

export interface BlindProps {
  /** iX `label`: the section name. */
  title: ReactNode;
  /** Short secondary text right-aligned in the header (iX `sublabel`): a count, a status. */
  meta?: ReactNode;
  /** iX name for `meta`; wins over it. */
  sublabel?: ReactNode;
  /** Icon before the title. */
  icon?: IconName;
  /** Buttons in the header, right side (iX `header-actions` slot). They don't toggle the blind. */
  actions?: ReactNode;
  /** iX status variant: a non-base status adds a 4px strip on the left edge. */
  variant?: Exclude<CardVariant, 'outline'>;
  /** iX outline chrome (default true): border-3 frame. false: filled background-1 surface. */
  outline?: boolean;
  /** Heading level of the header (default h3). */
  level?: 2 | 3 | 4 | 5;
  children: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

/** A collapsible section (iX blind). Stack several for content that should fold away. */
export function Blind({
  title,
  meta,
  sublabel,
  icon,
  actions,
  variant = 'base',
  outline = true,
  level = 3,
  children,
  open,
  defaultOpen = true,
  onOpenChange,
  className,
}: BlindProps) {
  const [isOpen, setOpen] = useControllableState(open, defaultOpen, onOpenChange);
  const id = useId();
  const contentId = `${id}-content`;
  const titleId = `${id}-title`;
  const Heading = `h${level}` as const;
  const secondary = sublabel ?? meta;
  return (
    <section
      className={cx(
        styles.blind,
        outline ? styles.outline : styles.filled,
        variant !== 'base' && styles.status,
        styles[`blind-${variant}`],
        !isOpen && styles.collapsed,
        className,
      )}
    >
      <div className={styles.chrome}>
        <div className={styles.headerWrapper}>
          <Heading className={styles.heading}>
            <button
              type="button"
              className={styles.header}
              aria-expanded={isOpen}
              aria-controls={contentId}
              aria-labelledby={titleId}
              onClick={() => setOpen(!isOpen)}
            />
          </Heading>
          <div className={styles.headerContent}>
            <Icon name="chevron-down-small" size="md" className={cx(styles.collapseIcon, isOpen && styles.open)} />
            {/* Hidden from assistive tech: it is read once, as the button's name. */}
            <div className={styles.headerTitle} id={titleId} aria-hidden="true">
              {icon && <Icon name={icon} size="md" className={styles.titleIcon} />}
              <div className={styles.titleRow}>
                <div className={styles.titleCol}>
                  <span className={styles.titleLabel}>{title}</span>
                </div>
                {secondary && (
                  <div className={styles.titleCol}>
                    <span className={styles.sublabel}>{secondary}</span>
                  </div>
                )}
              </div>
            </div>
            {actions && <div className={styles.headerActions}>{actions}</div>}
          </div>
        </div>
        <div
          id={contentId}
          role="region"
          aria-labelledby={titleId}
          aria-hidden={!isOpen || undefined}
          className={cx(styles.content, !isOpen && styles.hide)}
        >
          <div hidden={!isOpen}>{children}</div>
        </div>
      </div>
    </section>
  );
}
