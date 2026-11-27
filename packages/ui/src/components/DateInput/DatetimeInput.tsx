import { useMemo } from 'react';
import { useControllableState } from '../../utils/hooks';
import * as dt from '../DateTime/datetime';
import { DatetimePicker } from '../DatetimePicker/DatetimePicker';
import type { DatetimeValue } from '../DatetimePicker/DatetimePicker';
import { PickerField, useValidityChange } from './PickerField';
import type { PickerInputBaseProps } from './PickerField';

export interface DatetimeInputProps extends PickerInputBaseProps {
  /** The text in the field, a date and time in `format` when valid (controlled). */
  value?: string;
  /** The initial text (uncontrolled). */
  defaultValue?: string;
  /** Called with the new text on every keystroke and when the picker changes it (iX valueChange). */
  onChange?: (value: string) => void;
  /**
   * Date and time format as Luxon tokens (iX default `yyyy/LL/dd HH:mm:ss`). The picker uses
   * the part before the first time token for the calendar and the rest for the time.
   */
  format?: string;
  /** Earliest valid date, in `format` or as a date only. */
  minDate?: string;
  /** Latest valid date, in `format` or as a date only (the whole day counts). */
  maxDate?: string;
  /** Disables single days in the calendar and makes them invalid when typed (an addition to iX). */
  isDateDisabled?: (date: Date) => boolean;
  /** Earliest valid time, in the time part of `format`; with `minDate` only on that day. */
  minTime?: string;
  /** Latest valid time; with `maxDate` only on that day. */
  maxTime?: string;
  locale?: string;
  weekStartIndex?: number;
  showWeekNumbers?: boolean;
  /** Picks wait for Confirm; Cancel, Escape or a press outside discard them. Without it every pick applies at once. */
  requireConfirmation?: boolean;
  i18nDone?: string;
  i18nConfirm?: string;
  i18nCancel?: string;
  /** Header of the time part (iX default "Time"). */
  i18nTime?: string;
  /** Shown when the text is not a valid date and time and no `invalidText` is given. */
  i18nErrorDateTimeUnparsable?: string;
  ariaLabelCalendarButton?: string;
  ariaLabelPreviousMonthButton?: string;
  ariaLabelNextMonthButton?: string;
  /** The day marked as today in the calendar (default: now). */
  today?: Date;
}

/**
 * A text field for a date and time with a calendar button that opens the date and time
 * picker (iX ix-datetime-input). Typed text is checked against `format` and the limits.
 */
export function DatetimeInput({
  value,
  defaultValue,
  onChange,
  format = 'yyyy/LL/dd HH:mm:ss',
  minDate,
  maxDate,
  isDateDisabled,
  minTime,
  maxTime,
  locale,
  weekStartIndex = 0,
  showWeekNumbers = false,
  requireConfirmation = false,
  i18nDone = 'Done',
  i18nConfirm = 'Confirm',
  i18nCancel = 'Cancel',
  i18nTime = 'Time',
  i18nErrorDateTimeUnparsable = 'Date time is not valid',
  ariaLabelCalendarButton = 'Toggle calendar',
  ariaLabelPreviousMonthButton = 'Previous month',
  ariaLabelNextMonthButton = 'Next month',
  today,
  onValidityChange,
  label,
  ...rest
}: DatetimeInputProps) {
  const [text, setText] = useControllableState(value, defaultValue ?? '', onChange);
  const { dateFormat, timeFormat } = useMemo(() => dt.splitDateTimeFormat(format), [format]);

  /** A date limit in `format` or as a date only. */
  const parseLimit = (limit?: string) =>
    limit ? (dt.parseDate(limit, format, locale) ?? dt.parseDate(limit, dateFormat, locale)) : null;
  const minDay = parseLimit(minDate);
  const maxDay = parseLimit(maxDate);
  const parsed = text ? dt.parseDate(text, format, locale) : null;

  const isValidDate = (date: Date) => {
    if (!dt.isDayWithinRange(date, minDay, maxDay) || isDateDisabled?.(dt.startOfDay(date))) return false;
    // Time limits apply on the min and max days only, or on every day without date limits.
    const onLimitDay = !minDay && !maxDay;
    const lower = onLimitDay || (minDay && dt.isSameDay(date, minDay)) ? dt.parseTime(minTime, timeFormat, locale) : null;
    const upper = onLimitDay || (maxDay && dt.isSameDay(date, maxDay)) ? dt.parseTime(maxTime, timeFormat, locale) : null;
    if (lower && upper && dt.msOfDay(lower) > dt.msOfDay(upper)) return true;
    const ms = dt.msOfDay(dt.timeOf(date));
    return !(lower && ms < dt.msOfDay(lower)) && !(upper && ms > dt.msOfDay(upper));
  };
  const invalid = !!text && (!parsed || !isValidDate(parsed));
  useValidityChange(onValidityChange, !invalid, !!rest.required && !text);

  const pickerValue: DatetimeValue = parsed
    ? { from: dt.formatDate(parsed, dateFormat, locale), time: dt.formatDate(parsed, timeFormat, locale) }
    : {};
  const limitText = (date: Date | null) => (date ? dt.formatDate(date, dateFormat, locale) : undefined);

  /** Writes a picked date and time into the field; false while one of them is missing. */
  const applyPicked = (selection: DatetimeValue) => {
    const day = selection.from ? dt.parseDate(selection.from, dateFormat, locale) : null;
    const time = dt.parseTime(selection.time, timeFormat, locale);
    if (!day || !time) return false;
    const picked = dt.withTime(day, time);
    let next = dt.formatDate(picked, format, locale);
    // A time the clocks skip that day (daylight saving starts) can't be held by a Date, which moves
    // it on an hour. Write the time as picked instead, so the field shows it as not valid, as it does
    // when it is typed, rather than silently changing it.
    if (dt.msOfDay(dt.timeOf(picked)) !== dt.msOfDay(time)) {
      const shown = dt.formatDate(picked, timeFormat, locale);
      const asPicked = dt.formatDate(dt.withTime(new Date(2000, 0, 1), time), timeFormat, locale);
      const at = next.lastIndexOf(shown);
      if (at !== -1) next = next.slice(0, at) + asPicked + next.slice(at + shown.length);
    }
    setText(next);
    return true;
  };

  return (
    <PickerField
      {...rest}
      label={label}
      text={text}
      onTextChange={(next) => setText(next)}
      inputInvalid={invalid}
      invalidFallback={i18nErrorDateTimeUnparsable}
      icon="calendar"
      buttonLabel={ariaLabelCalendarButton}
      popupLabel={typeof label === 'string' ? label : ariaLabelCalendarButton}
      keyboardFocus={(popup) => popup.querySelector<HTMLElement>('[role="gridcell"][tabindex="0"]')}
      renderPicker={(api) => (
        <DatetimePicker
          embedded
          singleSelection
          value={pickerValue}
          onSelectionChange={(selection) => {
            // Without confirmation every pick applies at once (iX).
            if (!requireConfirmation) applyPicked(selection);
          }}
          onChange={(event) => {
            if (requireConfirmation && !applyPicked(event)) return;
            api.close(true);
          }}
          onDateCancel={() => api.close(true)}
          dateFormat={dateFormat}
          timeFormat={timeFormat}
          minDate={limitText(minDay)}
          maxDate={limitText(maxDay)}
          isDateDisabled={isDateDisabled}
          minTime={minTime}
          maxTime={maxTime}
          locale={locale}
          weekStartIndex={weekStartIndex}
          showWeekNumbers={showWeekNumbers}
          requireConfirmation={requireConfirmation}
          i18nDone={i18nDone}
          i18nConfirm={i18nConfirm}
          i18nCancel={i18nCancel}
          i18nTime={i18nTime}
          ariaLabelPreviousMonthButton={ariaLabelPreviousMonthButton}
          ariaLabelNextMonthButton={ariaLabelNextMonthButton}
          today={today}
        />
      )}
    />
  );
}
