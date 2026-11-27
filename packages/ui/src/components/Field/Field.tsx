import type { ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import styles from './Field.module.css';

export type ValidationState = 'invalid' | 'warning' | 'info' | 'valid';

export interface FieldMessageProps {
  helperText?: ReactNode;
  invalidText?: ReactNode;
  warningText?: ReactNode;
  infoText?: ReactNode;
  validText?: ReactNode;
}

export interface FieldProps extends FieldMessageProps {
  /** Visible label. Always show one in forms; a placeholder is never a label. */
  label?: ReactNode;
  required?: boolean;
  /** id of the control the label points to. */
  htmlFor?: string;
  /** id for the label (or legend) element, for controls that use aria-labelledby. */
  labelId?: string;
  /** id for the message element; the control references it with aria-describedby. */
  messageId?: string;
  /** Render the label as a <legend> inside a <fieldset> (radio and checkbox groups). */
  asGroup?: boolean;
  /** Role for the fieldset of a group, e.g. "radiogroup". It then also carries required and invalid. */
  groupRole?: 'group' | 'radiogroup';
  /** Content at the end of the label row, such as a slider's current value. */
  labelEnd?: ReactNode;
  /** Content at the end of the message row, such as a character count. */
  bottomEnd?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Picks the message to show: invalid over warning over info over valid over helper. */
export function fieldMessage(props: FieldMessageProps): { state?: ValidationState; text?: ReactNode } {
  if (props.invalidText) return { state: 'invalid', text: props.invalidText };
  if (props.warningText) return { state: 'warning', text: props.warningText };
  if (props.infoText) return { state: 'info', text: props.infoText };
  if (props.validText) return { state: 'valid', text: props.validText };
  if (props.helperText) return { text: props.helperText };
  return {};
}

const messageIcon: Record<ValidationState, IconName> = {
  invalid: 'error',
  warning: 'warning',
  info: 'info',
  valid: 'success',
};

/**
 * Label, control and validation message for one form field (iX field wrapper). The label is
 * body text in the secondary color (danger when invalid); the message sits under the control
 * with a status icon.
 */
export function Field({
  label,
  required,
  htmlFor,
  labelId,
  messageId,
  asGroup,
  groupRole,
  labelEnd,
  bottomEnd,
  children,
  className,
  ...messages
}: FieldProps) {
  const { state, text } = fieldMessage(messages);
  const labelClass = cx(styles.label, state === 'invalid' && styles.labelInvalid);
  const labelContent = label && (
    <>
      {label}
      {required && (
        <span className={styles.required} aria-hidden="true">
          *
        </span>
      )}
    </>
  );
  const bottom = (text || bottomEnd) && (
    <div className={styles.bottom}>
      {text && (
        <div id={messageId} className={cx(styles.message, state && styles[state])}>
          {state && <Icon name={messageIcon[state]} size="sm" className={styles.messageIcon} />}
          <span>{text}</span>
        </div>
      )}
      {bottomEnd && <div className={styles.bottomEnd}>{bottomEnd}</div>}
    </div>
  );

  if (asGroup) {
    return (
      <fieldset
        className={cx(styles.field, styles.group, className)}
        role={groupRole}
        aria-labelledby={groupRole && label && labelId ? labelId : undefined}
        aria-describedby={text && messageId ? messageId : undefined}
        aria-required={(groupRole === 'radiogroup' && required) || undefined}
        aria-invalid={(groupRole === 'radiogroup' && state === 'invalid') || undefined}
      >
        {label && (
          <legend id={labelId} className={cx(labelClass, styles.legend)}>
            {labelContent}
          </legend>
        )}
        {children}
        {bottom}
      </fieldset>
    );
  }

  return (
    <div className={cx(styles.field, className)}>
      {(label || labelEnd) && (
        <div className={styles.top}>
          {label ? (
            <label id={labelId} className={labelClass} htmlFor={htmlFor}>
              {labelContent}
            </label>
          ) : (
            <span />
          )}
          {labelEnd}
        </div>
      )}
      {children}
      {bottom}
    </div>
  );
}
