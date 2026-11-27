import { useId } from 'react';
import type { ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Field, fieldMessage } from '../Field/Field';
import type { FieldMessageProps, ValidationState } from '../Field/Field';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import { Tooltip } from '../Tooltip/Tooltip';
import styles from './CustomField.module.css';

/** Ids and state handed to render-function children, to wire up a custom control. */
export interface CustomFieldRenderProps {
  /** id of the label element: use it as the control's `aria-labelledby`. */
  labelId: string;
  /** id of the helper or validation text: use it as the control's `aria-describedby` (undefined when there is none). */
  messageId: string | undefined;
  /** The field shows invalid text. */
  invalid: boolean;
  required: boolean;
}

export interface CustomFieldProps extends FieldMessageProps {
  /** Label above the content. */
  label?: ReactNode;
  /** Marks the label with an asterisk (iX required). */
  required?: boolean;
  /** Show helper, info, warning, invalid and valid text in a tooltip under the content instead of below it (iX showTextAsTooltip). */
  showTextAsTooltip?: boolean;
  /**
   * id of the one labelable control inside (an input, select or textarea). The label then points at
   * it. Without it, plain children are wrapped in a group named by the label and described by the text.
   */
  htmlFor?: string;
  /**
   * The custom control. Pass a function to get the label and message ids and wire them to your
   * own control (then no group is added).
   */
  children: ReactNode | ((field: CustomFieldRenderProps) => ReactNode);
  /** Applied to the outer field wrapper. */
  className?: string;
}

const tooltipIcon: Record<ValidationState, IconName> = {
  invalid: 'error',
  warning: 'warning',
  info: 'info',
  valid: 'success',
};

/**
 * The iX field frame (label, helper text, validation text) around any content: a group of
 * toggles, a slider with an input, a chart picker (iX custom field). As wide as its content.
 */
export function CustomField({
  label,
  required = false,
  showTextAsTooltip = false,
  htmlFor,
  children,
  className,
  helperText,
  invalidText,
  warningText,
  infoText,
  validText,
}: CustomFieldProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const messages = { helperText, invalidText, warningText, infoText, validText };
  const { state, text } = fieldMessage(messages);
  const messageId = text ? `${id}-message` : undefined;
  const tooltipMode = showTextAsTooltip && Boolean(text);

  let content: ReactNode;
  if (typeof children === 'function') {
    content = children({ labelId, messageId, invalid: state === 'invalid', required });
  } else if (htmlFor) {
    content = children;
  } else {
    content = (
      <div
        role="group"
        aria-labelledby={label ? labelId : undefined}
        aria-describedby={messageId}
        className={styles.group}
      >
        {children}
      </div>
    );
  }

  const slot = <div className={styles.content}>{content}</div>;

  return (
    <Field
      label={label}
      required={required}
      htmlFor={htmlFor}
      labelId={labelId}
      messageId={messageId}
      className={cx(styles.customField, tooltipMode && styles.tooltipMode, className)}
      {...messages}
    >
      {tooltipMode ? (
        <Tooltip
          placement="bottom"
          delay={500}
          content={
            <span className={styles.tooltipText}>
              {state && <Icon name={tooltipIcon[state]} size="sm" className={styles[`tip-${state}`]} />}
              <span>{text}</span>
            </span>
          }
        >
          {slot}
        </Tooltip>
      ) : (
        slot
      )}
    </Field>
  );
}
