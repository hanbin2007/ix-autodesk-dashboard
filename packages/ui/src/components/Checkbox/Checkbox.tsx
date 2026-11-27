import { useMemo, createContext, useContext, useEffect, useId, useRef } from 'react';
import type { InputHTMLAttributes, ReactNode, Ref } from 'react';
import { cx } from '../../utils/cx';
import { mergeRefs } from '../../utils/hooks';
import { Field, fieldMessage } from '../Field/Field';
import type { FieldMessageProps, ValidationState } from '../Field/Field';
import styles from './Checkbox.module.css';

/** The validation state of the surrounding CheckboxGroup, applied to each box. */
const CheckboxGroupContext = createContext<ValidationState | undefined>(undefined);

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  label?: ReactNode;
  /** Partly checked (a "select all" over a partial selection). */
  indeterminate?: boolean;
  invalid?: boolean;
  ref?: Ref<HTMLInputElement>;
}

/** Turns one option on or off; the change applies when the form is saved (iX checkbox). */
export function Checkbox({ label, indeterminate = false, invalid, className, id, ref, ...rest }: CheckboxProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const innerRef = useRef<HTMLInputElement>(null);
  // One merged ref per (innerRef, ref) pair: a fresh one each render would re-run the consumer's ref.
  const mergedRef = useMemo(() => mergeRefs(innerRef, ref), [ref]);
  const groupState = useContext(CheckboxGroupContext);
  const state = invalid ? 'invalid' : groupState;
  useEffect(() => {
    if (innerRef.current) innerRef.current.indeterminate = indeterminate;
  }, [indeterminate]);

  return (
    <label
      className={cx(
        styles.checkbox,
        rest.disabled && styles.disabled,
        !label && styles.labelLess,
        state === 'invalid' && styles.invalid,
        state === 'warning' && styles.warning,
        state === 'info' && styles.info,
        className,
      )}
      htmlFor={inputId}
    >
      <span className={styles.button}>
        <input
          ref={mergedRef}
          id={inputId}
          type="checkbox"
          className={styles.input}
          aria-invalid={state === 'invalid' || undefined}
          aria-checked={indeterminate ? 'mixed' : undefined}
          {...rest}
        />
        <span className={styles.control} aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" focusable="false">
            <rect className={styles.dash} x="3" y="8" width="12" height="2" />
            <path className={styles.check} d="M3.65625 8.15625L8.4375 12.9375L14.625 3.9375" strokeWidth="2" />
          </svg>
        </span>
      </span>
      {label && <span className={styles.label}>{label}</span>}
    </label>
  );
}

export interface CheckboxGroupProps extends FieldMessageProps {
  label?: ReactNode;
  required?: boolean;
  /** Stack the boxes (default) or lay them out in a row. */
  direction?: 'column' | 'row';
  children: ReactNode;
  className?: string;
}

/** A labelled set of checkboxes with one helper or validation message (iX checkbox group). */
export function CheckboxGroup({ label, required, direction = 'column', children, className, ...messages }: CheckboxGroupProps) {
  const messageId = `${useId()}-message`;
  const { state } = fieldMessage(messages);
  return (
    <Field label={label} required={required} asGroup messageId={messageId} className={className} {...messages}>
      <CheckboxGroupContext.Provider value={state}>
        <div className={cx(styles.options, direction === 'row' && styles.row)}>{children}</div>
      </CheckboxGroupContext.Provider>
    </Field>
  );
}
