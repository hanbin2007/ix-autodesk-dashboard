import type { KeyboardEvent, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { useControllableState } from '../../utils/hooks';
import { Card } from '../Card/Card';
import type { CardVariant } from '../Card/Card';
import { CardAccordion } from '../CardAccordion/CardAccordion';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import styles from './PushCard.module.css';

export interface PushCardProps {
  icon?: IconName;
  /** The big number, e.g. open alarms. */
  notification?: ReactNode;
  heading?: ReactNode;
  subheading?: ReactNode;
  variant?: Exclude<CardVariant, 'outline'>;
  /** iX default is outline chrome (true); false gives the filled surface with the status strip. */
  outline?: boolean;
  /**
   * Makes the upper region (icon, number, heading) one target. Don't put controls in
   * `titleAction` when you use it.
   */
  onClick?: () => void;
  /** Shown right of the number (iX `title-action` slot), e.g. a Badge. */
  titleAction?: ReactNode;
  /** Content of the expandable section at the bottom. Without it there is no expand button. */
  children?: ReactNode;
  expanded?: boolean;
  defaultExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  /** Accessible name of the expand button. */
  expandLabel?: string;
  /** Stretch to the width of its grid cell instead of iX's 320 px. */
  fill?: boolean;
  className?: string;
}

/** iX push card: a notification count with icon, heading and an optional expandable list. */
export function PushCard({
  icon,
  notification,
  heading,
  subheading,
  variant = 'base',
  outline = true,
  onClick,
  titleAction,
  children,
  expanded,
  defaultExpanded = false,
  onExpandedChange,
  expandLabel = 'Show details',
  fill,
  className,
}: PushCardProps) {
  const [open, setOpen] = useControllableState(expanded, defaultExpanded, onExpandedChange);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onClick?.();
    }
  };
  return (
    <Card variant={variant} outline={outline} className={cx(styles.pushCard, fill && styles.fill, className)}>
      <div
        className={cx(styles.content, onClick && styles.clickable)}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onClick={onClick}
        onKeyDown={onClick ? onKeyDown : undefined}
      >
        <div className={styles.titleRow}>
          {icon && <Icon name={icon} size="xl" className={styles.icon} />}
          <span className={cx(styles.notification, 'typography-display-lg-sbold')}>{notification ?? 0}</span>
          {titleAction && <span className={styles.titleAction}>{titleAction}</span>}
        </div>
        {heading && <span className={cx(styles.heading, 'typography-h4')}>{heading}</span>}
        {subheading && <span className={cx(styles.subheading, 'typography-body-paragraph')}>{subheading}</span>}
      </div>
      {children !== undefined && (
        <CardAccordion
          className={styles.accordion}
          expanded={open}
          onExpandedChange={setOpen}
          outline={outline}
          expandLabel={expandLabel}
        >
          {children}
        </CardAccordion>
      )}
    </Card>
  );
}
