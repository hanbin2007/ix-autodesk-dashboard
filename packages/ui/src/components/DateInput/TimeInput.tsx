import { useControllableState } from '../../utils/hooks';
import * as dt from '../DateTime/datetime';
import { TimePicker } from '../TimePicker/TimePicker';
import { PickerField, useValidityChange } from './PickerField';
import type { PickerInputBaseProps } from './PickerField';

export interface TimeInputProps extends PickerInputBaseProps {
  /** The text in the field, a time in `format` when valid (controlled). */
  value?: string;
  /** The initial text (uncontrolled). */
  defaultValue?: string;
  /** Called with the new text on every keystroke and when a time is confirmed (iX valueChange). */
  onChange?: (value: string) => void;
  /** Time format as Luxon tokens (iX default `TT`, which is `HH:mm:ss`). It decides the picker columns. */
  format?: string;
  /** Earliest valid time, in `format`. */
  minTime?: string;
  /** Latest valid time, in `format`. */
  maxTime?: string;
  locale?: string;
  hourInterval?: number;
  minuteInterval?: number;
  secondInterval?: number;
  millisecondInterval?: number;
  /** Hides the "Time" header of the picker. */
  hideHeader?: boolean;
  /** Text of the picker's Confirm button (iX i18nSelectTime). */
  i18nSelectTime?: string;
  i18nCancel?: string;
  /** Header of the picker (iX default "Time"). */
  i18nTime?: string;
  i18nHourColumnHeader?: string;
  i18nMinuteColumnHeader?: string;
  i18nSecondColumnHeader?: string;
  i18nMillisecondColumnHeader?: string;
  i18nAm?: string;
  i18nPm?: string;
  /** Shown when the text is not a valid time and no `invalidText` is given. */
  i18nErrorTimeUnparsable?: string;
  /** Accessible name of the clock button. */
  ariaLabelTimeToggleButton?: string;
}

/**
 * A text field for a time with a clock button (iX ix-time-input). Typed text is checked
 * against `format`, `minTime` and `maxTime`. The picker applies a time with Confirm.
 */
export function TimeInput({
  value,
  defaultValue,
  onChange,
  format = 'TT',
  minTime,
  maxTime,
  locale,
  hourInterval,
  minuteInterval,
  secondInterval,
  millisecondInterval,
  hideHeader = false,
  i18nSelectTime = 'Confirm',
  i18nCancel = 'Cancel',
  i18nTime = 'Time',
  i18nHourColumnHeader,
  i18nMinuteColumnHeader,
  i18nSecondColumnHeader,
  i18nMillisecondColumnHeader,
  i18nAm,
  i18nPm,
  i18nErrorTimeUnparsable = 'Time is not valid',
  ariaLabelTimeToggleButton = 'Toggle time picker',
  onValidityChange,
  label,
  ...rest
}: TimeInputProps) {
  const [text, setText] = useControllableState(value, defaultValue ?? '', onChange);
  const parsed = dt.parseTime(text, format, locale);
  const outside = (() => {
    if (!parsed) return false;
    const min = dt.parseTime(minTime, format, locale);
    const max = dt.parseTime(maxTime, format, locale);
    if (min && max && dt.msOfDay(min) > dt.msOfDay(max)) return false;
    const ms = dt.msOfDay(parsed);
    return (!!min && ms < dt.msOfDay(min)) || (!!max && ms > dt.msOfDay(max));
  })();
  const invalid = !!text && (!parsed || outside);
  useValidityChange(onValidityChange, !invalid, !!rest.required && !text);

  return (
    <PickerField
      {...rest}
      label={label}
      text={text}
      onTextChange={(next) => setText(next)}
      inputInvalid={invalid}
      invalidFallback={i18nErrorTimeUnparsable}
      icon="clock"
      buttonLabel={ariaLabelTimeToggleButton}
      popupLabel={typeof label === 'string' ? label : i18nTime}
      keyboardFocus={(popup) => popup.querySelector<HTMLElement>('[role="option"][tabindex="0"]')}
      renderPicker={(api) => (
        <TimePicker
          embedded
          value={parsed ? text : undefined}
          onTimeSelect={(time) => {
            setText(time);
            api.close(true);
          }}
          onTimeCancel={() => api.close(true)}
          format={format}
          locale={locale}
          minTime={minTime}
          maxTime={maxTime}
          hourInterval={hourInterval}
          minuteInterval={minuteInterval}
          secondInterval={secondInterval}
          millisecondInterval={millisecondInterval}
          hideHeader={hideHeader}
          i18nConfirm={i18nSelectTime}
          i18nCancel={i18nCancel}
          i18nHeader={i18nTime}
          i18nHourColumnHeader={i18nHourColumnHeader}
          i18nMinuteColumnHeader={i18nMinuteColumnHeader}
          i18nSecondColumnHeader={i18nSecondColumnHeader}
          i18nMillisecondColumnHeader={i18nMillisecondColumnHeader}
          i18nAm={i18nAm}
          i18nPm={i18nPm}
        />
      )}
    />
  );
}
