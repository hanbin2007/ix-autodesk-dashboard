import { useMemo, useId, useRef, useState } from 'react';
import type { ChangeEvent, InputHTMLAttributes, ReactNode, Ref, TextareaHTMLAttributes } from 'react';
import { cx } from '../../utils/cx';
import { mergeRefs } from '../../utils/hooks';
import { shakeInput } from '../../utils/presence';
import { Field, fieldMessage } from '../Field/Field';
import type { FieldMessageProps, ValidationState } from '../Field/Field';
import { Icon } from '../Icon/Icon';
import styles from './Input.module.css';

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'>, FieldMessageProps {
  label?: ReactNode;
  /** Content inside the field before the text: an icon or a prefix. */
  start?: ReactNode;
  /** Content inside the field after the text: a unit or a small button. */
  end?: ReactNode;
  /** md is the iX input (32 px). sm (24 px) and lg (40 px) are extra sizes for dense bars and touch. */
  size?: 'sm' | 'md' | 'lg';
  /** Applied to the outer field wrapper. */
  className?: string;
  inputClassName?: string;
  /**
   * iX `allowedCharactersPattern`: a regular expression each typed character must match, e.g.
   * `[0-9A-F]`. Other keys are refused and the field shakes briefly, as in iX.
   */
  allowedCharactersPattern?: string;
  ref?: Ref<HTMLInputElement>;
}

/** Border color class for a validation state (iX colors no border for valid). */
function validationClass(state: ValidationState | undefined): string | undefined {
  if (state === 'invalid') return styles.invalid;
  if (state === 'warning') return styles.warning;
  if (state === 'info') return styles.info;
  return undefined;
}

/** Length of a value for the "12/80" counter iX shows under fields with a maxLength. */
function useLength(
  value: InputHTMLAttributes<HTMLInputElement>['value'],
  defaultValue: InputHTMLAttributes<HTMLInputElement>['defaultValue'],
): [number, (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void] {
  const [inner, setInner] = useState(() => String(defaultValue ?? '').length);
  const length = value !== undefined ? String(value ?? '').length : inner;
  return [length, (event) => setInner(event.target.value.length)];
}

/** Single-line text entry with label and validation text (iX input). */
export function Input({
  label,
  start,
  end,
  size = 'md',
  helperText,
  invalidText,
  warningText,
  infoText,
  validText,
  className,
  inputClassName,
  id,
  required,
  disabled,
  readOnly,
  maxLength,
  value,
  defaultValue,
  onChange,
  onKeyDown,
  allowedCharactersPattern,
  ref,
  ...rest
}: InputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;
  const messages = { helperText, invalidText, warningText, infoText, validText };
  const { state, text } = fieldMessage(messages);
  const innerRef = useRef<HTMLInputElement>(null);
  // One merged ref per (innerRef, ref) pair: a fresh one each render would re-run the consumer's ref.
  const mergedRef = useMemo(() => mergeRefs(innerRef, ref), [ref]);
  const [length, trackLength] = useLength(value, defaultValue);
  const showCount = maxLength !== undefined && maxLength > 0;

  return (
    <Field
      label={label}
      required={required}
      htmlFor={inputId}
      messageId={messageId}
      className={className}
      bottomEnd={showCount ? `${length}/${maxLength}` : undefined}
      {...messages}
    >
      <div
        className={cx(
          styles.control,
          styles[size],
          !disabled && !readOnly && validationClass(state),
          disabled && styles.disabled,
          readOnly && !disabled && styles.readOnly,
        )}
        onMouseDown={(event) => {
          // Clicking the padding, an icon or a unit focuses the input.
          if ((event.target as HTMLElement).closest('input, button, a, select, textarea, [tabindex]')) return;
          event.preventDefault();
          innerRef.current?.focus();
        }}
      >
        {start && <span className={cx(styles.adornment, styles.start)}>{start}</span>}
        <input
          ref={mergedRef}
          id={inputId}
          className={cx(styles.input, inputClassName)}
          required={required}
          disabled={disabled}
          readOnly={readOnly}
          maxLength={maxLength}
          value={value}
          defaultValue={defaultValue}
          onChange={(event) => {
            if (value === undefined) trackLength(event);
            onChange?.(event);
          }}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            // iX checkAllowedKeys: refuse a typed character the pattern doesn't allow, and shake.
            const printable = event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey;
            if (!allowedCharactersPattern || !printable || event.defaultPrevented) return;
            if (!new RegExp(allowedCharactersPattern).test(event.key)) {
              event.preventDefault();
              shakeInput(innerRef.current);
            }
          }}
          aria-invalid={state === 'invalid' || undefined}
          aria-describedby={text ? messageId : undefined}
          {...rest}
        />
        {end && <span className={cx(styles.adornment, styles.end)}>{end}</span>}
      </div>
    </Field>
  );
}

export interface SearchInputProps extends Omit<InputProps, 'type' | 'start' | 'value' | 'onChange'> {
  value: string;
  onValueChange: (value: string) => void;
}

/** A search field with a clear button. Give it an aria-label when there is no visible label. */
export function SearchInput({ value, onValueChange, placeholder = 'Search', ...rest }: SearchInputProps) {
  return (
    <Input
      type="search"
      value={value}
      placeholder={placeholder}
      onChange={(event) => onValueChange(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && value) {
          event.preventDefault();
          event.stopPropagation();
          onValueChange('');
        }
      }}
      start={<Icon name="search" size="sm" />}
      end={
        value && !rest.disabled && !rest.readOnly ? (
          <button
            type="button"
            className={cx(styles.iconButton, styles.oval)}
            aria-label="Clear search"
            onClick={() => onValueChange('')}
          >
            <Icon name="clear" size="sm" />
          </button>
        ) : undefined
      }
      {...rest}
    />
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement>, FieldMessageProps {
  label?: ReactNode;
  className?: string;
  ref?: Ref<HTMLTextAreaElement>;
}

/** Multi-line text entry (iX textarea). */
export function Textarea({
  label,
  helperText,
  invalidText,
  warningText,
  infoText,
  validText,
  className,
  id,
  required,
  disabled,
  readOnly,
  maxLength,
  value,
  defaultValue,
  onChange,
  rows = 4,
  ref,
  ...rest
}: TextareaProps) {
  const autoId = useId();
  const textareaId = id ?? autoId;
  const messageId = `${textareaId}-message`;
  const messages = { helperText, invalidText, warningText, infoText, validText };
  const { state, text } = fieldMessage(messages);
  const [length, trackLength] = useLength(value, defaultValue);
  const showCount = maxLength !== undefined && maxLength > 0;
  return (
    <Field
      label={label}
      required={required}
      htmlFor={textareaId}
      messageId={messageId}
      className={className}
      bottomEnd={showCount ? `${length}/${maxLength}` : undefined}
      {...messages}
    >
      <textarea
        ref={ref}
        id={textareaId}
        rows={rows}
        required={required}
        disabled={disabled}
        readOnly={readOnly}
        maxLength={maxLength}
        value={value}
        defaultValue={defaultValue}
        onChange={(event) => {
          if (value === undefined) trackLength(event);
          onChange?.(event);
        }}
        className={cx(styles.textarea, !disabled && !readOnly && validationClass(state))}
        aria-invalid={state === 'invalid' || undefined}
        aria-describedby={text ? messageId : undefined}
        {...rest}
      />
    </Field>
  );
}
