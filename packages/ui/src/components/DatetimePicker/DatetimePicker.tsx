import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { cx } from '../../utils/cx';
import { useControllableState } from '../../utils/hooks';
import { DatePicker } from '../DatePicker/DatePicker';
import type { DateChangeEvent } from '../DatePicker/DatePicker';
import { ConfirmationFooter, DateTimeCard } from '../DateTime/DateTimeCard';
import * as dt from '../DateTime/datetime';
import { TimePicker } from '../TimePicker/TimePicker';
import styles from './DatetimePicker.module.css';

/** A date (or range) and a time, as text in the picker's `dateFormat` and `timeFormat`. */
export interface DatetimeValue {
  /** The date, or the start of the range, in `dateFormat`. */
  from?: string;
  /** The end of the range, in `dateFormat`. Not used with `singleSelection`. */
  to?: string;
  /** The time, in `timeFormat`. */
  time?: string;
}

/** What Done or Confirm reports (iX DatetimeSelectEvent). */
export interface DatetimeSelectEvent extends DatetimeValue {
  isoFrom?: string;
  isoTo?: string;
  /** The time as ISO 8601 (13:07:04.000+02:00). */
  isoTime?: string;
}

export interface DatetimePickerProps {
  /** The applied selection (controlled). */
  value?: DatetimeValue;
  /** The initial selection (uncontrolled). */
  defaultValue?: DatetimeValue;
  /** Done or Confirm applied the selection. */
  onChange?: (event: DatetimeSelectEvent) => void;
  /** Same moment as `onChange` (iX dateSelect). */
  onDateSelect?: (event: DatetimeSelectEvent) => void;
  /**
   * A date was picked, not applied yet (iX dateChange). Also reports the restored date on Cancel.
   * `value` is the applied selection: update it from `onChange`, not from this.
   */
  onDateChange?: (event: DateChangeEvent) => void;
  /** A time was picked, not applied yet (iX timeChange). Also reports the restored time on Cancel. */
  onTimeChange?: (time: string) => void;
  /** Cancel discarded the picks (iX dateCancel). */
  onDateCancel?: () => void;
  /** After every pick: the whole selection shown, date and time, before it is applied. */
  onSelectionChange?: (value: DatetimeValue) => void;
  /** Pick one date instead of a range. Time limits (`minTime`, `maxTime`) need it. */
  singleSelection?: boolean;
  /** Earliest selectable date, in `dateFormat`. */
  minDate?: string;
  /** Latest selectable date, in `dateFormat`. */
  maxDate?: string;
  /** Disables single days (an addition to iX). Called with each day at midnight. */
  isDateDisabled?: (date: Date) => boolean;
  /** iX default `yyyy/LL/dd`. */
  dateFormat?: string;
  /** iX default `HH:mm:ss`. */
  timeFormat?: string;
  /**
   * Earliest selectable time, in `timeFormat`. With `minDate` it only applies on that day;
   * without dates on every day. Ignored in range mode (as in iX).
   */
  minTime?: string;
  /** Latest selectable time, in `timeFormat`. With `maxDate` it only applies on that day. */
  maxTime?: string;
  /** Picks wait for Confirm; Cancel discards them. Without it, Done applies them. */
  requireConfirmation?: boolean;
  i18nDone?: string;
  i18nConfirm?: string;
  i18nCancel?: string;
  /** Header of the time part (iX default "Time"). */
  i18nTime?: string;
  i18nAm?: string;
  i18nPm?: string;
  i18nHourColumnHeader?: string;
  i18nMinuteColumnHeader?: string;
  i18nSecondColumnHeader?: string;
  i18nMillisecondColumnHeader?: string;
  ariaLabelPreviousMonthButton?: string;
  ariaLabelNextMonthButton?: string;
  /** First column of the week: 0 Monday (default) to 6 Sunday. */
  weekStartIndex?: number;
  locale?: string;
  showWeekNumbers?: boolean;
  /** Inside another surface (a dropdown): no shadow of its own. */
  embedded?: boolean;
  /** The day marked as today (default: now). */
  today?: Date;
  id?: string;
  className?: string;
  style?: CSSProperties;
}

const EMPTY: DatetimeValue = {};

function sameValue(a: DatetimeValue, b: DatetimeValue): boolean {
  return (a.from || '') === (b.from || '') && (a.to || '') === (b.to || '') && (a.time || '') === (b.time || '');
}

/**
 * A calendar and a time selector in one card for picking a date and time (iX
 * ix-datetime-picker). Picks are applied with Done, or with Confirm when
 * `requireConfirmation` is set; Cancel discards them.
 */
export function DatetimePicker({
  value,
  defaultValue,
  onChange,
  onDateSelect,
  onDateChange,
  onTimeChange,
  onDateCancel,
  onSelectionChange,
  singleSelection = false,
  minDate,
  maxDate,
  isDateDisabled,
  dateFormat = 'yyyy/LL/dd',
  timeFormat = 'HH:mm:ss',
  minTime,
  maxTime,
  requireConfirmation = false,
  i18nDone = 'Done',
  i18nConfirm = 'Confirm',
  i18nCancel = 'Cancel',
  i18nTime = 'Time',
  i18nAm = 'AM',
  i18nPm = 'PM',
  i18nHourColumnHeader = 'hr',
  i18nMinuteColumnHeader = 'min',
  i18nSecondColumnHeader = 'sec',
  i18nMillisecondColumnHeader = 'ms',
  ariaLabelPreviousMonthButton = 'Previous month',
  ariaLabelNextMonthButton = 'Next month',
  weekStartIndex = 0,
  locale,
  showWeekNumbers = false,
  embedded = false,
  today,
  id,
  className,
  style,
}: DatetimePickerProps) {
  const [current, setCurrent] = useControllableState<DatetimeValue>(value, defaultValue ?? EMPTY);
  // Without a time the time picker shows the current time; it becomes part of the selection.
  const [defaultTime] = useState(() => dt.formatDate(new Date(), timeFormat, locale));
  const [pending, setPending] = useState<DatetimeValue | null>(null);

  // A new value from outside drops the picks, unless it only echoes them back.
  const currentKey = `${current.from ?? ''}|${current.to ?? ''}|${current.time ?? ''}`;
  const [seenKey, setSeenKey] = useState(currentKey);
  if (seenKey !== currentKey) {
    setSeenKey(currentKey);
    if (pending && !sameValue(pending, current)) setPending(null);
  }

  const shown = pending ?? current;
  const dateOnlyFormat = useMemo(() => dt.splitDateTimeFormat(dateFormat).dateFormat, [dateFormat]);
  const parseDay = (text?: string) =>
    text ? (dt.parseDate(text, dateFormat, locale) ?? dt.parseDate(text, dateOnlyFormat, locale)) : null;

  const minDay = parseDay(minDate);
  const maxDay = parseDay(maxDate);

  /** Time limits on the shown day: with date limits only on those days, never in range mode. */
  const constraints = (() => {
    if (!singleSelection) return { minTime: undefined, maxTime: undefined };
    if (!minDay && !maxDay) return { minTime, maxTime };
    const day = parseDay(shown.from);
    if (!day) return { minTime: undefined, maxTime: undefined };
    return {
      minTime: minDay && dt.isSameDay(day, minDay) ? minTime : undefined,
      maxTime: maxDay && dt.isSameDay(day, maxDay) ? maxTime : undefined,
    };
  })();

  const isTimeOutside = (time?: string) => {
    const parsed = dt.parseTime(time, timeFormat, locale);
    if (!parsed) return false;
    const min = dt.parseTime(constraints.minTime, timeFormat, locale);
    const max = dt.parseTime(constraints.maxTime, timeFormat, locale);
    if (min && max && dt.msOfDay(min) > dt.msOfDay(max)) return false;
    const ms = dt.msOfDay(parsed);
    return (!!min && ms < dt.msOfDay(min)) || (!!max && ms > dt.msOfDay(max));
  };

  /** A date that parses and can be picked (within the limits, not disabled). */
  const isSelectableDay = (text?: string) => {
    const day = parseDay(text);
    return !!day && dt.isDayWithinRange(day, minDay, maxDay) && !isDateDisabled?.(dt.startOfDay(day));
  };
  const hasCompleteDate = (selection: DatetimeValue) =>
    isSelectableDay(selection.from) && (singleSelection || isSelectableDay(selection.to));

  const select = (change: DatetimeValue) => {
    const next = { ...shown, ...change };
    setPending(sameValue(next, current) ? null : next);
    onSelectionChange?.(next);
  };

  const dateEvent = (selection: DatetimeValue): DateChangeEvent => ({
    from: selection.from,
    to: singleSelection ? undefined : selection.to,
    isoFrom: dt.toISODate(parseDay(selection.from)),
    isoTo: singleSelection ? undefined : dt.toISODate(parseDay(selection.to)),
  });

  const apply = () => {
    if (primaryDisabled) return;
    const selection: DatetimeValue = {
      from: shown.from,
      to: singleSelection ? undefined : shown.to,
      time: shown.time || defaultTime,
    };
    setCurrent(selection);
    setPending(null);
    const time = dt.parseTime(selection.time, timeFormat, locale);
    const event: DatetimeSelectEvent = {
      ...selection,
      ...dateEvent(selection),
      isoTime: time ? dt.toISOTime(dt.withTime(new Date(), time)) : undefined,
    };
    onChange?.(event);
    onDateSelect?.(event);
  };

  const cancel = () => {
    if (pending) {
      setPending(null);
      if ((pending.from || '') !== (current.from || '') || (pending.to || '') !== (current.to || ''))
        onDateChange?.(dateEvent(current));
      if ((pending.time || '') !== (current.time || '')) onTimeChange?.(current.time || defaultTime);
    }
    onDateCancel?.();
  };

  const primaryDisabled =
    !hasCompleteDate(shown) ||
    !dt.parseTime(shown.time || defaultTime, timeFormat, locale) ||
    isTimeOutside(shown.time || defaultTime) ||
    (hasCompleteDate(current) && !!current.time && !pending);

  return (
    <div id={id} className={cx(styles.datetimePicker, className)} style={style}>
      <DateTimeCard
        embedded={embedded}
        corners="rounded"
        noPadding
        footer={
          <ConfirmationFooter
            layout="responsive"
            requireConfirmation={requireConfirmation}
            i18nDone={i18nDone}
            i18nConfirm={i18nConfirm}
            i18nCancel={i18nCancel}
            primaryActionDisabled={primaryDisabled}
            onDone={apply}
            onConfirm={apply}
            onCancel={cancel}
          />
        }
      >
        <div className={styles.row}>
          <div className={styles.dateColumn}>
            <DatePicker
              value={{ from: shown.from, to: shown.to }}
              onDateChange={(event) => {
                select({
                  from: event.from,
                  to: singleSelection ? undefined : event.to,
                  time: shown.time || current.time || defaultTime,
                });
                onDateChange?.(event);
              }}
              format={dateFormat}
              singleSelection={singleSelection}
              minDate={minDate}
              maxDate={maxDate}
              isDateDisabled={isDateDisabled}
              weekStartIndex={weekStartIndex}
              locale={locale}
              showWeekNumbers={showWeekNumbers}
              today={today}
              embedded
              corners="left"
              ariaLabelPreviousMonthButton={ariaLabelPreviousMonthButton}
              ariaLabelNextMonthButton={ariaLabelNextMonthButton}
            />
          </div>
          <div className={styles.timeColumn}>
            <TimePicker
              value={shown.time || defaultTime}
              onChange={(time) => {
                select({ time });
                onTimeChange?.(time);
              }}
              format={timeFormat}
              locale={locale}
              minTime={constraints.minTime}
              maxTime={constraints.maxTime}
              embedded
              hideFooter
              i18nHeader={i18nTime}
              i18nAm={i18nAm}
              i18nPm={i18nPm}
              i18nHourColumnHeader={i18nHourColumnHeader}
              i18nMinuteColumnHeader={i18nMinuteColumnHeader}
              i18nSecondColumnHeader={i18nSecondColumnHeader}
              i18nMillisecondColumnHeader={i18nMillisecondColumnHeader}
            />
          </div>
        </div>
      </DateTimeCard>
    </div>
  );
}
