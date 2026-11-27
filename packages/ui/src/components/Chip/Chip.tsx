import type { HTMLAttributes, MouseEventHandler, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import type { StatusVariant } from '../Badge/Badge';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import styles from './Chip.module.css';

export interface ChipProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'onClick'> {
  children: ReactNode;
  /** iX chip colors: filled in the variant color, or with `outline` a variant-colored frame and icon. */
  variant?: StatusVariant;
  icon?: IconName;
  /** Lower emphasis: transparent with a variant-colored frame and icon. */
  outline?: boolean;
  /**
   * Makes the chip a toggle (filters): pressed while selected. Toggle chips take the iX filter-chip
   * look (24px, accent frame and text while selected, with a check mark).
   */
  selected?: boolean;
  /**
   * The iX filter-chip look for a chip that is not a toggle, e.g. an applied filter with `onClose`
   * next to toggle chips.
   */
  filter?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  /** Shows a remove button and calls this when pressed. */
  onClose?: () => void;
  closeLabel?: string;
  disabled?: boolean;
}

/** Tags, filters and selections users can click or remove (iX chip / filter chip). For read-only status, use Badge. */
export function Chip({
  children,
  // iX default: an accent chip.
  variant = 'accent',
  icon,
  outline,
  selected,
  filter,
  onClick,
  onClose,
  closeLabel,
  disabled,
  className,
  ...rest
}: ChipProps) {
  const interactive = Boolean(onClick);
  const filterLook = filter || selected !== undefined;
  // A filter chip shows the accent frame while it applies: when selected, or always if not a toggle.
  const filterActive = filterLook && selected !== false;
  const body = (
    <>
      {filterLook && selected && <Icon name="single-check" size="sm" className={styles.icon} />}
      {icon && <Icon name={icon} size={filterLook ? 'sm' : 'md'} className={styles.icon} />}
      <span className={styles.text}>{children}</span>
    </>
  );
  return (
    <span
      className={cx(
        styles.chip,
        filterLook ? styles.filterChip : styles[variant],
        !filterLook && (outline ? styles.outline : styles.filled),
        filterActive && styles.filterActive,
        onClose && styles.closable,
        interactive && styles.interactive,
        disabled && styles.disabled,
        className,
      )}
      {...rest}
    >
      {interactive ? (
        <button type="button" className={styles.main} aria-pressed={selected} disabled={disabled} onClick={onClick}>
          {body}
        </button>
      ) : (
        <span className={styles.main}>{body}</span>
      )}
      {onClose && (
        <button
          type="button"
          className={styles.close}
          aria-label={closeLabel ?? `Remove ${typeof children === 'string' ? children : ''}`.trim()}
          disabled={disabled}
          onClick={onClose}
        >
          <Icon name="close-small" size="sm" />
        </button>
      )}
    </span>
  );
}
