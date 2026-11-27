import { useId, useMemo, useRef, useState } from 'react';
import type { ClipboardEvent, FocusEvent, InputHTMLAttributes, KeyboardEvent, ReactNode, Ref } from 'react';
import { cx } from '../../utils/cx';
import { mergeRefs, useControllableState } from '../../utils/hooks';
import { shakeInput } from '../../utils/presence';
import { fieldMessage } from '../Field/Field';
import type { FieldMessageProps, ValidationState } from '../Field/Field';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/Icon';
import { IconButton } from '../IconButton/IconButton';
import { Input } from '../Input/Input';
import { Tooltip } from '../Tooltip/Tooltip';
import styles from './NumberInput.module.css';

/** What is wrong with the value, checked once the field has been left (iX native validity). */
export interface NumberInputValidity {
  valid: boolean;
  /** Required and empty. */
  valueMissing: boolean;
  /** Below `min`. */
  rangeUnderflow: boolean;
  /** Above `max`. */
  rangeOverflow: boolean;
  /** Text that is not a number. */
  badInput: boolean;
}

export interface NumberInputProps
  extends Omit<
      InputHTMLAttributes<HTMLInputElement>,
      'size' | 'type' | 'value' | 'defaultValue' | 'onChange' | 'min' | 'max' | 'step' | 'readOnly'
    >,
    FieldMessageProps {
  label?: ReactNode;
  /**
   * The value (controlled). `null` is an empty field. Scientific notation (1E6) is accepted while
   * typing and shown as a plain number once the field is left.
   */
  value?: number | null;
  /** Starting value when uncontrolled. iX default: 0. Pass `null` to start empty. */
  defaultValue?: number | null;
  /**
   * Called on every change (iX valueChange): typing, the stepper buttons and the arrow keys.
   * An empty field reports 0 unless `allowEmptyValueChange` is set (as in iX).
   */
  onValueChange?: (value: number | null) => void;
  /** Report an empty field as `null` instead of 0 (iX allowEmptyValueChange). */
  allowEmptyValueChange?: boolean;
  /** Called when the field is left or Enter is pressed and the value differs from when it got focus (iX ixChange). */
  onCommit?: (value: number | null) => void;
  /** Called when the validity found on leaving the field changes (iX validityStateChange). */
  onValidityChange?: (validity: NumberInputValidity) => void;
  min?: number;
  max?: number;
  /** Amount added or taken away by the stepper buttons and the arrow keys. Default 1. */
  step?: number;
  /** Shows minus and plus buttons at the end of the field (iX showStepperButtons). */
  showStepperButtons?: boolean;
  /** Text alignment in the field: end (iX default) or start. */
  textAlignment?: 'start' | 'end';
  /** iX readonly. `readOnly` works too. */
  readonly?: boolean;
  readOnly?: boolean;
  /** Characters the field accepts, as a regular expression tested on each typed key (iX allowedCharactersPattern). */
  allowedCharactersPattern?: string;
  /** Enter does not submit the surrounding form (iX suppressSubmitOnEnter). */
  suppressSubmitOnEnter?: boolean;
  /** Show the helper and validation text in a tooltip under the field instead of below it. */
  showTextAsTooltip?: boolean;
  /** Content inside the field before the number: an icon or a prefix (iX start slot). */
  start?: ReactNode;
  /** Content inside the field after the number: a unit (iX end slot). Comes before the stepper buttons. */
  end?: ReactNode;
  /** Accessible name of the minus button. */
  decrementLabel?: string;
  /** Accessible name of the plus button. */
  incrementLabel?: string;
  /** Applied to the outer field wrapper. */
  className?: string;
  inputClassName?: string;
  ref?: Ref<HTMLInputElement>;
}

/** Characters a number can be typed with: digits, exponent, sign and decimal separators. */
const INVALID_NUMBER_CHARACTERS = /[^\dEe+\-.,]/;

/** Parses typed text: '' and anything that isn't a number give null. */
export function parseNumber(text: string): number | null {
  if (text.trim() === '') return null;
  const parsed = Number.parseFloat(text);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatNumber(value: number | null | undefined): string {
  return value === null || value === undefined ? '' : String(value);
}

/** Decimal places of a number, counting a negative exponent (1e-3 has 3). */
function decimalPlaces(value: number): number {
  const match = /(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(String(value));
  if (!match) return 0;
  return Math.max(0, (match[1] ? match[1].length : 0) - (match[2] ? Number(match[2]) : 0));
}

/** Adds or takes away one step, rounds away floating point noise and keeps the result in range. */
export function stepNumber(
  current: number | null,
  direction: 1 | -1,
  step = 1,
  min?: number,
  max?: number,
): number {
  const base = current ?? 0;
  let next = base + direction * step;
  next = Number(next.toFixed(Math.min(100, Math.max(decimalPlaces(base), decimalPlaces(step)))));
  if (min !== undefined) next = Math.max(next, min);
  if (max !== undefined) next = Math.min(next, max);
  return next;
}

function checkValidity(
  text: string,
  value: number | null,
  required: boolean | undefined,
  min: number | undefined,
  max: number | undefined,
  nativeBadInput = false,
): NumberInputValidity {
  // A number field reports '' for text it can't read ("1e", "-"); the browser flags it as bad input.
  const badInput = nativeBadInput || (text.trim() !== '' && value === null);
  const valueMissing = Boolean(required) && text.trim() === '' && !badInput;
  const rangeUnderflow = value !== null && min !== undefined && value < min;
  const rangeOverflow = value !== null && max !== undefined && value > max;
  return {
    valid: !badInput && !valueMissing && !rangeUnderflow && !rangeOverflow,
    valueMissing,
    rangeUnderflow,
    rangeOverflow,
    badInput,
  };
}

/** The message shown for a validity problem when no `invalidText` is given. */
function validityMessage(validity: NumberInputValidity, min?: number, max?: number): string | undefined {
  if (validity.valid) return undefined;
  if (validity.valueMissing) return 'Enter a value.';
  if (validity.badInput) return 'Enter a number.';
  if (min !== undefined && max !== undefined) return `Enter a value from ${min} to ${max}.`;
  if (validity.rangeUnderflow && min !== undefined) return `Enter ${min} or more.`;
  if (validity.rangeOverflow && max !== undefined) return `Enter ${max} or less.`;
  return undefined;
}

const tooltipIcon: Record<ValidationState, IconName> = {
  invalid: 'error',
  warning: 'warning',
  info: 'info',
  valid: 'success',
};

/**
 * Text field for a number (iX number input): optional minus and plus stepper buttons, arrow keys
 * step by `step`, `min` and `max` bound the steps and mark the field invalid when left out of
 * range. Label and validation texts as on every iX field.
 */
export function NumberInput({
  label,
  value,
  defaultValue = 0,
  onValueChange,
  allowEmptyValueChange = false,
  onCommit,
  onValidityChange,
  min,
  max,
  step = 1,
  showStepperButtons = false,
  textAlignment = 'end',
  readonly,
  readOnly,
  disabled,
  required,
  allowedCharactersPattern,
  suppressSubmitOnEnter = false,
  showTextAsTooltip = false,
  start,
  end,
  decrementLabel = 'Decrease value',
  incrementLabel = 'Increase value',
  helperText,
  invalidText,
  warningText,
  infoText,
  validText,
  className,
  inputClassName,
  id,
  style,
  onKeyDown,
  onFocus,
  onBlur,
  onPaste,
  ref,
  ...rest
}: NumberInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const isReadOnly = Boolean(readonly ?? readOnly);
  const innerRef = useRef<HTMLInputElement>(null);
  const inputRef = useMemo(() => mergeRefs(innerRef, ref), [ref]);
  const [current, setCurrent] = useControllableState<number | null>(value, defaultValue, onValueChange);

  // The text in the field. It follows the value unless it already shows it (an empty field that
  // reports 0, or "1e3" for 1000 while typing).
  const [draft, setDraft] = useState(() => formatNumber(current));
  const [shownValue, setShownValue] = useState(current);
  if (!Object.is(shownValue, current)) {
    setShownValue(current);
    const fromDraft = parseNumber(draft);
    const sameValue = Object.is(fromDraft, current) || (fromDraft === null && current === 0 && !allowEmptyValueChange);
    if (!sameValue) setDraft(formatNumber(current));
  }

  const [touched, setTouched] = useState(false);
  const [badInput, setBadInput] = useState(false);
  const focusValue = useRef<number | null>(null);
  const lastValid = useRef(true);

  const report = (next: number | null) => setCurrent(next === null && !allowEmptyValueChange ? 0 : next);
  const validity = checkValidity(draft, parseNumber(draft), required, min, max, badInput);

  const updateValidity = (text: string, nativeBadInput = false) => {
    const next = checkValidity(text, parseNumber(text), required, min, max, nativeBadInput);
    if (lastValid.current !== next.valid) {
      lastValid.current = next.valid;
      onValidityChange?.(next);
    }
  };

  const commit = (next: number | null) => {
    if (!Object.is(focusValue.current, next)) {
      focusValue.current = next;
      onCommit?.(next);
    }
  };

  const stepBy = (direction: 1 | -1) => {
    if (disabled || isReadOnly) return;
    const text = innerRef.current?.value ?? draft;
    const next = stepNumber(parseNumber(text), direction, step, min, max);
    const nextText = String(next);
    setDraft(nextText);
    setBadInput(false);
    setTouched(true);
    updateValidity(nextText);
    report(next);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || disabled || isReadOnly) return;
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      stepBy(event.key === 'ArrowUp' ? 1 : -1);
      return;
    }
    if (event.key === 'Enter') {
      if (suppressSubmitOnEnter) event.preventDefault();
      commit(parseNumber(event.currentTarget.value));
      return;
    }
    const printable = event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey;
    if (!printable) return;
    const refused = allowedCharactersPattern
      ? !new RegExp(allowedCharactersPattern).test(event.key)
      : INVALID_NUMBER_CHARACTERS.test(event.key);
    if (refused) {
      event.preventDefault();
      shakeInput(innerRef.current);
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    onPaste?.(event);
    const text = event.clipboardData?.getData('text') ?? '';
    if (INVALID_NUMBER_CHARACTERS.test(text)) event.preventDefault();
  };

  const handleFocus = (event: FocusEvent<HTMLInputElement>) => {
    focusValue.current = parseNumber(event.currentTarget.value);
    onFocus?.(event);
  };

  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    const text = event.currentTarget.value;
    const parsed = parseNumber(text);
    const nativeBadInput = event.currentTarget.validity?.badInput ?? false;
    // iX shows the parsed number once the field is left: "1e3" becomes "1000", "007" becomes "7".
    if (parsed !== null) setDraft(String(parsed));
    setBadInput(nativeBadInput);
    setTouched(true);
    updateValidity(text, nativeBadInput);
    commit(parsed);
    onBlur?.(event);
  };

  // Validation: given texts first; else what the value check found once the field was left.
  const ownMessage = touched && !disabled && !isReadOnly ? validityMessage(validity, min, max) : undefined;
  const messages: FieldMessageProps = {
    helperText,
    invalidText: invalidText ?? ownMessage,
    warningText,
    infoText,
    validText,
  };
  const { state, text } = fieldMessage(messages);
  const tooltipMode = showTextAsTooltip && Boolean(text);
  const showSteppers = showStepperButtons && !disabled && !isReadOnly;

  const stepper = showSteppers ? (
    <span className={styles.stepper}>
      <IconButton
        icon="minus"
        label={decrementLabel}
        variant="subtle-tertiary"
        size="16"
        noTooltip
        tabIndex={-1}
        className={styles.stepButton}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => stepBy(-1)}
      />
      <IconButton
        icon="plus"
        label={incrementLabel}
        variant="subtle-tertiary"
        size="16"
        noTooltip
        tabIndex={-1}
        className={styles.stepButton}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => stepBy(1)}
      />
    </span>
  ) : null;

  const field = (
    <Input
      {...rest}
      ref={inputRef}
      id={inputId}
      type="number"
      autoComplete="off"
      label={label}
      required={required}
      disabled={disabled}
      readOnly={isReadOnly}
      min={min}
      max={max}
      step={step}
      value={draft}
      onChange={(event) => {
        const nextText = event.target.value;
        setDraft(nextText);
        setBadInput(event.target.validity?.badInput ?? false);
        report(parseNumber(nextText));
      }}
      onKeyDown={handleKeyDown}
      onPaste={handlePaste}
      onFocus={handleFocus}
      onBlur={handleBlur}
      start={start}
      end={
        end || stepper ? (
          <>
            {end}
            {stepper}
          </>
        ) : undefined
      }
      style={{ ...style, textAlign: textAlignment }}
      className={cx(
        styles.numberInput,
        showStepperButtons && styles.withStepper,
        tooltipMode && styles.tooltipMode,
        className,
      )}
      inputClassName={cx(styles.input, inputClassName)}
      {...messages}
    />
  );

  if (!tooltipMode || !text) return field;
  return (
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
      <div className={styles.tooltipAnchor}>{field}</div>
    </Tooltip>
  );
}
