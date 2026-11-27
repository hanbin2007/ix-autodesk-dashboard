import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { InputHTMLAttributes, ReactNode, Ref } from 'react';
import { cx } from '../../utils/cx';
import { mergeRefs, useLatest } from '../../utils/hooks';
import { PickerPopup } from '../DateTime/PickerPopup';
import type { FieldMessageProps } from '../Field/Field';
import type { IconName } from '../Icon/Icon';
import { IconButton } from '../IconButton/IconButton';
import { Input } from '../Input/Input';
import styles from './DateInput.module.css';

/** What the date, time and date-time inputs report through `onValidityChange`. */
export interface PickerValidityState {
  /** The text is empty or a valid value within the limits. */
  valid: boolean;
  /** `required` and empty. */
  valueMissing: boolean;
}

/** Props the date, time and date-time inputs share with the framework Input. */
export interface PickerInputBaseProps
  extends FieldMessageProps,
    Omit<
      InputHTMLAttributes<HTMLInputElement>,
      'value' | 'defaultValue' | 'onChange' | 'size' | 'type' | 'min' | 'max' | 'children'
    > {
  label?: ReactNode;
  /** md is the iX input (32 px); sm and lg are the framework's extra sizes. */
  size?: 'sm' | 'md' | 'lg';
  /** Text alignment in the field (iX textAlignment). */
  textAlignment?: 'start' | 'end';
  /** Enter does not submit the surrounding form. */
  suppressSubmitOnEnter?: boolean;
  /** Called when the text becomes valid or invalid (iX validityStateChange). */
  onValidityChange?: (state: PickerValidityState) => void;
  /** Applied to the outer wrapper. */
  className?: string;
  /** The native input. */
  ref?: Ref<HTMLInputElement>;
}

export interface PickerApi {
  /** Closes the picker; `refocus` puts focus back in the field. */
  close: (refocus?: boolean) => void;
}

interface PickerFieldProps extends PickerInputBaseProps {
  text: string;
  onTextChange: (text: string, api: PickerApi) => void;
  /** The text can't be parsed or is out of range: shows `invalidText`, else `invalidFallback`. */
  inputInvalid: boolean;
  invalidFallback: string;
  icon: IconName;
  /** Accessible name of the picker button. */
  buttonLabel: string;
  /** Accessible name of the dropdown. */
  popupLabel: string;
  /** The element to focus when the picker opens from the keyboard. */
  keyboardFocus: (popup: HTMLElement) => HTMLElement | null | undefined;
  renderPicker: (api: PickerApi) => ReactNode;
}

/** Calls `onValidityChange` when the validity changes, and once on mount. */
export function useValidityChange(
  callback: ((state: PickerValidityState) => void) | undefined,
  valid: boolean,
  valueMissing: boolean,
): void {
  const callbackRef = useLatest(callback);
  useEffect(() => {
    callbackRef.current?.({ valid, valueMissing });
  }, [valid, valueMissing, callbackRef]);
}

/**
 * A text field with a picker button that opens the picker in a dropdown (the shell of iX
 * ix-date-input, ix-time-input and ix-datetime-input). The button keeps focus in the field;
 * Arrow Down or Arrow Up in the field opens the picker and moves focus into it; Escape closes
 * it and returns to the field; focus or a press outside closes it.
 */
export function PickerField({
  text,
  onTextChange,
  inputInvalid,
  invalidFallback,
  icon,
  buttonLabel,
  popupLabel,
  keyboardFocus,
  renderPicker,
  label,
  size,
  textAlignment = 'start',
  suppressSubmitOnEnter = false,
  onValidityChange: _onValidityChange,
  className,
  ref,
  helperText,
  invalidText,
  warningText,
  infoText,
  validText,
  disabled,
  readOnly,
  onKeyDown,
  ...rest
}: PickerFieldProps) {
  const [open, setOpen] = useState(false);
  const [fromKeyboard, setFromKeyboard] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const anchorRef = useRef<HTMLElement | null>(null);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const trackInput = useCallback((node: HTMLInputElement | null) => {
    inputRef.current = node;
    // The bordered box around the input is what the dropdown lines up with.
    anchorRef.current = node?.parentElement ?? null;
  }, []);
  const inputRefs = useMemo(() => mergeRefs(trackInput, ref), [trackInput, ref]);

  const interactive = !disabled && !readOnly;
  const show = (keyboard: boolean) => {
    if (!interactive) return;
    setFromKeyboard(keyboard);
    setOpen(true);
  };
  const api: PickerApi = {
    close: (refocus = false) => {
      setOpen(false);
      if (refocus) inputRef.current?.focus({ preventScroll: true });
    },
  };

  useEffect(() => {
    if (!interactive) setOpen(false);
  }, [interactive]);

  // Unparsable or out-of-range text also fails native form validation (iX reports it to the form).
  const validityMessage = inputInvalid ? (typeof invalidText === 'string' ? invalidText : invalidFallback) : '';
  useEffect(() => {
    inputRef.current?.setCustomValidity(validityMessage);
  }, [validityMessage]);

  return (
    <div ref={wrapperRef} className={cx(styles.pickerField, open && styles.open, className)}>
      <Input
        {...rest}
        ref={inputRefs}
        label={label}
        size={size}
        value={text}
        disabled={disabled}
        readOnly={readOnly}
        autoComplete="off"
        inputClassName={textAlignment === 'end' ? styles.alignEnd : undefined}
        helperText={helperText}
        invalidText={inputInvalid ? (invalidText ?? invalidFallback) : invalidText}
        warningText={warningText}
        infoText={infoText}
        validText={validText}
        onChange={(event) => onTextChange(event.target.value, api)}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented) return;
          if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && interactive) {
            event.preventDefault();
            if (open) {
              const popup = popupRef.current;
              (popup && keyboardFocus(popup))?.focus();
            } else {
              show(true);
            }
          } else if (event.key === 'Enter' && suppressSubmitOnEnter) {
            event.preventDefault();
          }
        }}
        end={
          interactive ? (
            <IconButton
              icon={icon}
              label={buttonLabel}
              variant="subtle-tertiary"
              size="16"
              noTooltip
              tabIndex={-1}
              aria-haspopup="dialog"
              aria-expanded={open}
              className={styles.fieldButton}
              // Keep focus in the field: opening the picker does not leave it (iX).
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                if (open) setOpen(false);
                else show(false);
                inputRef.current?.focus({ preventScroll: true });
              }}
            />
          ) : undefined
        }
      />
      <PickerPopup
        open={open}
        anchorRef={anchorRef}
        popupRef={popupRef}
        ownerRefs={[wrapperRef]}
        role="dialog"
        aria-label={popupLabel}
        autoFocus={fromKeyboard ? keyboardFocus : false}
        onClose={(reason) => api.close(reason === 'escape')}
      >
        {renderPicker(api)}
      </PickerPopup>
    </div>
  );
}
