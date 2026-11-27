import { useMemo } from 'react';
import { useControllableState } from '../../utils/hooks';
import { DatePicker } from '../DatePicker/DatePicker';
import * as dt from '../DateTime/datetime';
import { PickerField, useValidityChange } from './PickerField';
import type { PickerInputBaseProps } from './PickerField';

export interface DateInputProps extends PickerInputBaseProps {
  /** The text in the field, a date in `format` when valid (controlled). */
  value?: string;
  /** The initial text (uncontrolled). */
  defaultValue?: string;
  /** Called with the new text on every keystroke and when a date is picked (iX valueChange). */
  onChange?: (value: string) => void;
  /** Date format as Luxon tokens (iX default `yyyy/LL/dd`). */
  format?: string;
  /** Earliest valid date, in `format`. Earlier dates are invalid and disabled in the calendar. */
  minDate?: string;
  /** Latest valid date, in `format`. */
  maxDate?: string;
  /** Disables single days in the calendar and makes them invalid when typed (an addition to iX). */
  isDateDisabled?: (date: Date) => boolean;
  /** Locale for month and weekday names and name tokens. Default: the browser's. */
  locale?: string;
  /** First column of the week: 0 Monday (default) to 6 Sunday. */
  weekStartIndex?: number;
  showWeekNumbers?: boolean;
  /** A date picked in the calendar waits for Confirm; Cancel, Escape or a press outside discard it. */
  requireConfirmation?: boolean;
  i18nConfirm?: string;
  i18nCancel?: string;
  /** Shown when the text is not a valid date and no `invalidText` is given. */
  i18nErrorDateUnparsable?: string;
  /** Accessible name of the calendar button. */
  ariaLabelCalendarButton?: string;
  ariaLabelPreviousMonthButton?: string;
  ariaLabelNextMonthButton?: string;
  /** The day marked as today in the calendar (default: now). */
  today?: Date;
}

/**
 * A text field for a date with a calendar button (iX ix-date-input). Typed text is checked
 * against `format`, `minDate` and `maxDate`; invalid text shows `invalidText` or "Date is not
 * valid". Arrow Down in the field opens the calendar.
 */
export function DateInput({
  value,
  defaultValue,
  onChange,
  format = 'yyyy/LL/dd',
  minDate,
  maxDate,
  isDateDisabled,
  locale,
  weekStartIndex = 0,
  showWeekNumbers = false,
  requireConfirmation = false,
  i18nConfirm = 'Confirm',
  i18nCancel = 'Cancel',
  i18nErrorDateUnparsable = 'Date is not valid',
  ariaLabelCalendarButton = 'Open calendar',
  ariaLabelPreviousMonthButton = 'Previous month',
  ariaLabelNextMonthButton = 'Next month',
  today,
  onValidityChange,
  label,
  ...rest
}: DateInputProps) {
  const [text, setText] = useControllableState(value, defaultValue ?? '', onChange);
  const min = useMemo(() => (minDate ? dt.parseDate(minDate, format, locale) : null), [minDate, format, locale]);
  const max = useMemo(() => (maxDate ? dt.parseDate(maxDate, format, locale) : null), [maxDate, format, locale]);
  const isValidText = (candidate: string) => {
    const date = dt.parseDate(candidate, format, locale);
    return !!date && dt.isDayWithinRange(date, min, max) && !isDateDisabled?.(dt.startOfDay(date));
  };
  const invalid = !!text && !isValidText(text);
  useValidityChange(onValidityChange, !invalid, !!rest.required && !text);

  return (
    <PickerField
      {...rest}
      label={label}
      text={text}
      onTextChange={(next, api) => {
        setText(next);
        // iX: a complete, valid date typed while the calendar is open closes it.
        if (next && isValidText(next)) api.close(false);
      }}
      inputInvalid={invalid}
      invalidFallback={i18nErrorDateUnparsable}
      icon="calendar"
      buttonLabel={ariaLabelCalendarButton}
      popupLabel={typeof label === 'string' ? label : ariaLabelCalendarButton}
      keyboardFocus={(popup) => popup.querySelector<HTMLElement>('[role="gridcell"][tabindex="0"]')}
      renderPicker={(api) => (
        <DatePicker
          embedded
          singleSelection
          value={{ from: text && !invalid ? text : undefined }}
          onChange={(event) => {
            setText(event.from ?? '');
            api.close(true);
          }}
          onDateCancel={() => api.close(true)}
          format={format}
          locale={locale}
          minDate={minDate}
          maxDate={maxDate}
          isDateDisabled={isDateDisabled}
          weekStartIndex={weekStartIndex}
          showWeekNumbers={showWeekNumbers}
          requireConfirmation={requireConfirmation}
          i18nConfirm={i18nConfirm}
          i18nCancel={i18nCancel}
          ariaLabelPreviousMonthButton={ariaLabelPreviousMonthButton}
          ariaLabelNextMonthButton={ariaLabelNextMonthButton}
          today={today}
        />
      )}
    />
  );
}
