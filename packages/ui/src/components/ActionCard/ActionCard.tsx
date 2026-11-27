import type { ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Card } from '../Card/Card';
import type { CardVariant } from '../Card/Card';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import styles from './ActionCard.module.css';

export interface ActionCardProps {
  /** Short task name, e.g. "Add device". */
  heading?: ReactNode;
  subheading?: ReactNode;
  icon?: IconName;
  /** Starts the task. Without it the card is shown but can't be pressed (iX `clickable="false"`). */
  onClick?: () => void;
  selected?: boolean;
  variant?: Exclude<CardVariant, 'outline'>;
  /** iX default is outline chrome (true); false gives the filled surface. */
  outline?: boolean;
  /** Stretch to the width (and height) of its grid cell instead of iX's 200 px width. */
  fill?: boolean;
  /** Accessible name when the visible text isn't enough. */
  'aria-label'?: string;
  children?: ReactNode;
  className?: string;
}

/** iX action card: a pressable card that starts a task (icon, heading, subheading). */
export function ActionCard({
  heading,
  subheading,
  icon,
  onClick,
  selected,
  variant = 'base',
  outline = true,
  fill,
  children,
  className,
  ...rest
}: ActionCardProps) {
  return (
    <Card
      variant={variant}
      outline={outline}
      selected={selected}
      onClick={onClick}
      aria-label={rest['aria-label']}
      className={cx(styles.actionCard, fill && styles.fill, className)}
    >
      <div className={styles.content}>
        {icon && <Icon name={icon} size="xl" className={styles.icon} />}
        <div className={styles.text}>
          {heading && <span className={cx(styles.heading, 'typography-h4')}>{heading}</span>}
          {subheading && <span className={cx(styles.subheading, 'typography-h5')}>{subheading}</span>}
          {children}
        </div>
      </div>
    </Card>
  );
}
