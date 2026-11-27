import type { CSSProperties, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Button } from '../Button/Button';
import styles from './DateTime.module.css';

/** Corner style of a date or time card: all rounded, only the left or right side, or none. */
export type DateTimeCardCorners = 'rounded' | 'left' | 'right' | 'straight';

export interface DateTimeCardProps {
  /** Inside another surface (a dropdown, the date and time picker): no shadow of its own. */
  embedded?: boolean;
  corners?: DateTimeCardCorners;
  /** Header content, set off by a separator. */
  header?: ReactNode;
  /** Footer content, set off by a separator. */
  footer?: ReactNode;
  /** Content padding of the time picker (no bottom padding). */
  timePickerAppearance?: boolean;
  /** No content padding. */
  noPadding?: boolean;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/**
 * The card the date and time pickers sit in (iX ix-date-time-card): background 3, a separator
 * under the header and above the footer, and a shadow when it stands alone.
 */
export function DateTimeCard({
  embedded = false,
  corners = 'rounded',
  header,
  footer,
  timePickerAppearance,
  noPadding,
  children,
  className,
  style,
}: DateTimeCardProps) {
  return (
    <div className={cx(styles.card, !embedded && styles.standalone, styles[corners], className)} style={style}>
      {header != null && (
        <div className={styles.headerContainer}>
          <div className={styles.cardHeader}>{header}</div>
          <div className={styles.separator} />
        </div>
      )}
      <div
        className={cx(
          styles.content,
          timePickerAppearance && styles.contentTimePicker,
          noPadding && styles.contentNoPadding,
        )}
      >
        {children}
      </div>
      {footer != null && (
        <div className={styles.footerContainer}>
          <div className={styles.separator} />
          <div className={styles.cardFooter}>{footer}</div>
        </div>
      )}
    </div>
  );
}

export interface ConfirmationFooterProps {
  /** Cancel and Confirm instead of a single Done button. */
  requireConfirmation?: boolean;
  i18nDone?: string;
  i18nConfirm?: string;
  i18nCancel?: string;
  /** Disables Done or Confirm. */
  primaryActionDisabled?: boolean;
  /** end: right-aligned row; center: stacked and centered (narrow pickers); responsive: full width under 576 px. */
  layout?: 'end' | 'center' | 'full-width' | 'responsive';
  onDone?: () => void;
  onConfirm?: () => void;
  onCancel?: () => void;
  className?: string;
}

/** The footer of the date and time pickers: Done, or Cancel and Confirm (iX confirmation footer). */
export function ConfirmationFooter({
  requireConfirmation = false,
  i18nDone = 'Done',
  i18nConfirm = 'Confirm',
  i18nCancel = 'Cancel',
  primaryActionDisabled = false,
  layout = 'end',
  onDone,
  onConfirm,
  onCancel,
  className,
}: ConfirmationFooterProps) {
  return (
    <div className={cx(styles.confirmationFooter, styles[`layout-${layout}`], className)}>
      {requireConfirmation && (
        <Button variant="secondary" onClick={onCancel}>
          {i18nCancel}
        </Button>
      )}
      <Button disabled={primaryActionDisabled} onClick={requireConfirmation ? onConfirm : onDone}>
        {requireConfirmation ? i18nConfirm : i18nDone}
      </Button>
    </div>
  );
}
