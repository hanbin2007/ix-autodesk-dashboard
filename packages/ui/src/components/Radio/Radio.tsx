import { createContext, useContext, useId } from 'react';
import type { InputHTMLAttributes, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { useControllableState } from '../../utils/hooks';
import { Field, fieldMessage } from '../Field/Field';
import type { FieldMessageProps, ValidationState } from '../Field/Field';
import styles from './Radio.module.css';

interface GroupContext {
  name: string;
  value: string | null;
  setValue: (value: string) => void;
  disabled?: boolean;
  state?: ValidationState;
}

const RadioGroupContext = createContext<GroupContext | null>(null);

export interface RadioGroupProps<V extends string = string> extends FieldMessageProps {
  label: ReactNode;
  value?: V | null;
  defaultValue?: V | null;
  onChange?: (value: V) => void;
  name?: string;
  disabled?: boolean;
  required?: boolean;
  /** vertical stacks the options (iX direction "column"); horizontal puts them in a row. */
  orientation?: 'vertical' | 'horizontal';
  children: ReactNode;
  className?: string;
}

/** One choice from a small set (two to five options). For longer lists use Select (iX radio group). */
export function RadioGroup<V extends string = string>({
  label,
  value,
  defaultValue = null,
  onChange,
  name,
  disabled,
  required,
  orientation = 'vertical',
  children,
  className,
  ...messages
}: RadioGroupProps<V>) {
  const autoId = useId();
  const labelId = `${autoId}-label`;
  const messageId = `${autoId}-message`;
  const { state } = fieldMessage(messages);
  const [current, setCurrent] = useControllableState<V | null>(value, defaultValue, (next) => {
    if (next !== null) onChange?.(next);
  });
  // The fieldset is the radiogroup: named by its legend, described by the message.
  return (
    <Field
      label={label}
      required={required}
      asGroup
      groupRole="radiogroup"
      labelId={labelId}
      messageId={messageId}
      className={className}
      {...messages}
    >
      <RadioGroupContext.Provider
        value={{ name: name ?? autoId, value: current, setValue: (v) => setCurrent(v as V), disabled, state }}
      >
        <div className={cx(styles.options, styles[orientation])}>{children}</div>
      </RadioGroupContext.Provider>
    </Field>
  );
}

export interface RadioProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value'> {
  value: string;
  label: ReactNode;
}

/** One option of a RadioGroup (iX radio): a 20 px circle with an 8 px dot when chosen. */
export function Radio({ value, label, className, disabled, id, ...rest }: RadioProps) {
  const group = useContext(RadioGroupContext);
  const autoId = useId();
  const inputId = id ?? autoId;
  const isDisabled = disabled ?? group?.disabled;
  const state = group?.state;
  return (
    <label
      className={cx(
        styles.radio,
        isDisabled && styles.disabled,
        state === 'invalid' && styles.invalid,
        state === 'warning' && styles.warning,
        state === 'info' && styles.info,
        className,
      )}
      htmlFor={inputId}
    >
      <span className={styles.button}>
        <input
          id={inputId}
          type="radio"
          className={styles.input}
          name={group?.name}
          value={value}
          checked={group ? group.value === value : undefined}
          onChange={() => group?.setValue(value)}
          disabled={isDisabled}
          {...rest}
        />
        <span className={styles.control} aria-hidden="true">
          <span className={styles.dot} />
        </span>
      </span>
      <span className={styles.label}>{label}</span>
    </label>
  );
}
