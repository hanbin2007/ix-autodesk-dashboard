import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent } from 'react';
import { cx } from '../../utils/cx';
import { useControllableState } from '../../utils/hooks';
import { ConfirmationFooter, DateTimeCard } from '../DateTime/DateTimeCard';
import type { DateTimeCardCorners } from '../DateTime/DateTimeCard';
import * as dt from '../DateTime/datetime';
import type { TimeOfDay } from '../DateTime/datetime';
import styles from './TimePicker.module.css';

export interface TimePickerProps {
  /** The applied time, in `format` (controlled). Empty: the picker shows the current time. */
  value?: string;
  /** The initial time (uncontrolled). */
  defaultValue?: string;
  /**
   * The applied time changed: on Confirm, or on every pick with `hideFooter`. Feed this one,
   * not `onTimeChange`, back into `value`.
   */
  onChange?: (time: string) => void;
  /** Every pick, also one not confirmed yet, and the restored time on Cancel (iX timeChange). */
  onTimeChange?: (time: string) => void;
  /** Confirm applied the time (iX timeSelect). */
  onTimeSelect?: (time: string) => void;
  /** Cancel discarded the picked time (iX timeCancel). */
  onTimeCancel?: () => void;
  /**
   * Time format as Luxon tokens; it decides the columns (iX default `TT`, which is `HH:mm:ss`).
   * `h`, `hh` or `a` switch to a 12-hour clock with an AM/PM column.
   */
  format?: string;
  /** Locale for the AM/PM labels and for parsing. Default: the browser's. */
  locale?: string;
  /** Earliest selectable time, in `format`. Ignored when later than `maxTime`. */
  minTime?: string;
  /** Latest selectable time, in `format`. */
  maxTime?: string;
  /** Step of the hour column (iX default 1). */
  hourInterval?: number;
  /** Step of the minute column (iX default 1). */
  minuteInterval?: number;
  /** Step of the second column (iX default 1). */
  secondInterval?: number;
  /** Step of the millisecond column (iX default 100). */
  millisecondInterval?: number;
  corners?: DateTimeCardCorners;
  /** Inside another surface: no shadow of its own. */
  embedded?: boolean;
  /** Hides the "Time" header. */
  hideHeader?: boolean;
  /** Hides Cancel and Confirm: every pick is applied at once (used inside the date and time picker). */
  hideFooter?: boolean;
  i18nConfirm?: string;
  i18nCancel?: string;
  /** Header text (iX default "Time"). */
  i18nHeader?: string;
  i18nHourColumnHeader?: string;
  i18nMinuteColumnHeader?: string;
  i18nSecondColumnHeader?: string;
  i18nMillisecondColumnHeader?: string;
  /** AM label; default from the locale. */
  i18nAm?: string;
  /** PM label; default from the locale. */
  i18nPm?: string;
  id?: string;
  className?: string;
  style?: CSSProperties;
}

type Unit = 'hour' | 'minute' | 'second' | 'millisecond';

interface Column {
  unit: Unit;
  header: string;
  values: number[];
}

/** iX: a positive whole step within the unit's range, rendering at most 1000 values. */
function isValidInterval(unit: Unit, value: number, twelveHour: boolean): boolean {
  if (!Number.isInteger(value) || value <= 0) return false;
  const range = unit === 'hour' ? (twelveHour ? 12 : 24) : unit === 'millisecond' ? 1000 : 60;
  const max = unit === 'hour' ? (twelveHour ? 12 : 23) : unit === 'millisecond' ? 999 : 59;
  return value <= max && Math.ceil(range / value) <= 1000;
}

function range(length: number, map: (index: number) => number): number[] {
  return Array.from({ length }, (_, index) => map(index));
}

function pad(unit: Unit, value: number): string {
  return unit === 'millisecond' ? String(value).padStart(3, '0') : String(value).padStart(2, '0');
}

const SPAN: Record<Unit, number> = { hour: 3_600_000, minute: 60_000, second: 1000, millisecond: 1 };

/**
 * A time selector with a column per unit of the format (iX ix-time-picker): hours, minutes,
 * seconds and milliseconds, with steps, a 12-hour clock with AM/PM, and min and max times.
 * Picks wait for Confirm; Cancel restores the applied time. Arrow keys move within a column,
 * Enter or Space picks, Tab moves to the next column.
 */
export function TimePicker({
  value,
  defaultValue,
  onChange,
  onTimeChange,
  onTimeSelect,
  onTimeCancel,
  format = 'TT',
  locale,
  minTime,
  maxTime,
  hourInterval = 1,
  minuteInterval = 1,
  secondInterval = 1,
  millisecondInterval = 100,
  corners = 'rounded',
  embedded = false,
  hideHeader = false,
  hideFooter = false,
  i18nConfirm = 'Confirm',
  i18nCancel = 'Cancel',
  i18nHeader = 'Time',
  i18nHourColumnHeader = 'hr',
  i18nMinuteColumnHeader = 'min',
  i18nSecondColumnHeader = 'sec',
  i18nMillisecondColumnHeader = 'ms',
  i18nAm,
  i18nPm,
  id,
  className,
  style,
}: TimePickerProps) {
  const [current, setCurrent] = useControllableState<string>(value, defaultValue ?? '');
  const units = useMemo(() => dt.timeUnitsOf(format), [format]);
  const twelveHour = units.twelveHour;
  const committed = useMemo(() => dt.parseTime(current, format, locale), [current, format, locale]);
  const [clock] = useState(() => dt.timeOf(new Date()));
  const [pending, setPending] = useState<TimeOfDay | null>(null);
  const text = (time: TimeOfDay) => dt.formatTime(time, format, locale);

  /**
   * `time` as precise as the format shows, as parsing reads it: the units the format leaves out
   * below its largest one are zero. Without this the current time's seconds, which `HH:mm`
   * can't show or change, would push 22:00 past a `maxTime` of 22:00.
   */
  const toPrecision = (time: TimeOfDay): TimeOfDay => {
    const rounded = { ...time };
    let below = false;
    for (const unit of ['hour', 'minute', 'second', 'millisecond'] as const) {
      if (units[unit]) below = true;
      else if (below) rounded[unit] = 0;
    }
    return rounded;
  };
  const now = toPrecision(clock);

  // A new value from outside drops a pending pick, unless it only echoes the pick back.
  const [seenValue, setSeenValue] = useState(current);
  if (seenValue !== current) {
    setSeenValue(current);
    if (pending && (!committed || text(committed) !== text(pending))) setPending(null);
  }

  const shown = pending ?? committed ?? now;
  const [amLabel, pmLabel] = dt.meridiems(locale);
  const am = i18nAm ?? amLabel;
  const pm = i18nPm ?? pmLabel;
  const isPm = shown.hour >= 12;

  const bounds = useMemo(() => {
    const min = minTime ? dt.parseTime(minTime, format, locale) : null;
    const max = maxTime ? dt.parseTime(maxTime, format, locale) : null;
    if (min && max && dt.msOfDay(min) > dt.msOfDay(max)) return { min: null, max: null };
    return { min: min ? dt.msOfDay(min) : null, max: max ? dt.msOfDay(max) : null };
  }, [minTime, maxTime, format, locale]);
  const isOutside = (time: TimeOfDay) => {
    const ms = dt.msOfDay(toPrecision(time));
    return (bounds.min !== null && ms < bounds.min) || (bounds.max !== null && ms > bounds.max);
  };

  const step = (unit: Unit, interval: number, fallback: number) =>
    isValidInterval(unit, interval, twelveHour) ? interval : fallback;
  const hourStep = step('hour', hourInterval, 1);
  const columns: Column[] = [];
  if (units.hour)
    columns.push({
      unit: 'hour',
      header: i18nHourColumnHeader,
      values: twelveHour
        ? range(Math.ceil(12 / hourStep), (i) => i * hourStep + 1).filter((hour) => hour <= 12)
        : range(Math.ceil(24 / hourStep), (i) => i * hourStep),
    });
  if (units.minute) {
    const s = step('minute', minuteInterval, 1);
    columns.push({ unit: 'minute', header: i18nMinuteColumnHeader, values: range(Math.ceil(60 / s), (i) => i * s) });
  }
  if (units.second) {
    const s = step('second', secondInterval, 1);
    columns.push({ unit: 'second', header: i18nSecondColumnHeader, values: range(Math.ceil(60 / s), (i) => i * s) });
  }
  if (units.millisecond) {
    const s = step('millisecond', millisecondInterval, 100);
    columns.push({
      unit: 'millisecond',
      header: i18nMillisecondColumnHeader,
      values: range(Math.ceil(1000 / s), (i) => i * s),
    });
  }

  /** The number a column shows for a time: 1 to 12 on a 12-hour clock. */
  const rawOf = (unit: Unit, time: TimeOfDay) =>
    unit === 'hour' && twelveHour ? time.hour % 12 || 12 : time[unit];

  const withUnit = (base: TimeOfDay, unit: Unit, raw: number): TimeOfDay => {
    if (unit !== 'hour') return { ...base, [unit]: raw };
    if (!twelveHour) return { ...base, hour: Math.min(raw, 23) };
    const hour = isPm ? (raw === 12 ? 12 : raw + 12) : raw === 12 ? 0 : raw;
    return { ...base, hour };
  };

  /** A value is selectable when any time it stands for (the whole hour, minute...) is within bounds. */
  const canSelect = (unit: Unit, raw: number) => {
    if (bounds.min === null && bounds.max === null) return true;
    const candidate = withUnit(shown, unit, raw);
    const start =
      unit === 'hour'
        ? dt.msOfDay({ hour: candidate.hour, minute: 0, second: 0, millisecond: 0 })
        : unit === 'minute'
          ? dt.msOfDay({ ...candidate, second: 0, millisecond: 0 })
          : unit === 'second'
            ? dt.msOfDay({ ...candidate, millisecond: 0 })
            : dt.msOfDay(candidate);
    const end = start + SPAN[unit] - 1;
    return !(bounds.min !== null && end < bounds.min) && !(bounds.max !== null && start > bounds.max);
  };

  const apply = (time: TimeOfDay) => {
    const formatted = text(time);
    if (hideFooter) {
      setCurrent(formatted);
      onChange?.(formatted);
    } else {
      setPending(committed && text(committed) === formatted ? null : time);
    }
    onTimeChange?.(formatted);
  };

  const select = (unit: Unit, raw: number) => {
    if (rawOf(unit, shown) === raw || !canSelect(unit, raw)) return;
    apply(withUnit(shown, unit, raw));
  };

  const setMeridiem = (pmWanted: boolean) => {
    if (pmWanted === isPm) return;
    let next = { ...shown, hour: shown.hour + (pmWanted ? 12 : -12) };
    if (isOutside(next)) {
      // The same clock time is out of bounds there: take the nearest bound in that half of the day.
      const ms = dt.msOfDay(next);
      const bound = bounds.min !== null && ms < bounds.min ? bounds.min : bounds.max;
      const half = pmWanted ? [43_200_000, 86_400_000] : [0, 43_200_000];
      if (bound === null || bound < half[0]! || bound >= half[1]!) return;
      next = dt.timeFromMs(bound);
    }
    apply(next);
  };

  /* Focus: one tab stop per column, arrows move within it (iX roving tabindex). */
  const listRefs = useRef<Partial<Record<Unit | 'meridiem', HTMLDivElement | null>>>({});
  const [remembered, setRemembered] = useState<Partial<Record<Unit, number>>>({});
  const [focusedMeridiem, setFocusedMeridiem] = useState<'AM' | 'PM' | null>(null);
  const tabStopOf = (column: Column) => {
    const selectable = column.values.filter((v) => canSelect(column.unit, v));
    const last = remembered[column.unit];
    if (last !== undefined && selectable.includes(last)) return last;
    const selected = rawOf(column.unit, shown);
    return selectable.includes(selected) ? selected : selectable[0];
  };

  /** Scrolls only the list, so the element is visible. */
  const reveal = (list: HTMLElement, element: HTMLElement) => {
    const listRect = list.getBoundingClientRect();
    const rect = element.getBoundingClientRect();
    if (rect.top < listRect.top) list.scrollTop -= listRect.top - rect.top + 1;
    else if (rect.bottom > listRect.bottom) list.scrollTop += rect.bottom - listRect.bottom + 1;
  };

  const onColumnKeyDown = (event: KeyboardEvent<HTMLDivElement>, column: Column) => {
    const active = Number((event.target as HTMLElement).dataset.value);
    const { values } = column;
    let next: number | undefined;
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      let index = values.indexOf(active);
      if (index === -1) index = direction === 1 ? -1 : values.length;
      for (let i = 0; i < values.length; i++) {
        index = (index + direction + values.length) % values.length;
        if (canSelect(column.unit, values[index]!)) {
          next = values[index];
          break;
        }
      }
    } else if (event.key === 'Home' || event.key === 'End') {
      const selectable = values.filter((v) => canSelect(column.unit, v));
      next = event.key === 'Home' ? selectable[0] : selectable[selectable.length - 1];
    } else {
      return;
    }
    event.preventDefault();
    if (next === undefined) return;
    setRemembered((prev) => ({ ...prev, [column.unit]: next }));
    const list = listRefs.current[column.unit];
    const element = list?.querySelector<HTMLElement>(`[data-value="${next}"]`);
    if (list && element) {
      element.focus({ preventScroll: true });
      reveal(list, element);
    }
  };

  const onMeridiemKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown' && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    const current = (event.target as HTMLElement).dataset.meridiem;
    const target =
      event.key === 'Home' ? 'AM' : event.key === 'End' ? 'PM' : current === 'AM' ? 'PM' : 'AM';
    listRefs.current.meridiem?.querySelector<HTMLElement>(`[data-meridiem="${target}"]`)?.focus();
  };

  // Scroll each column so its selected value sits at the top (iX), when it changes.
  const scrolled = useRef<Partial<Record<Unit, number>>>({});
  useLayoutEffect(() => {
    for (const column of columns) {
      const raw = rawOf(column.unit, shown);
      if (scrolled.current[column.unit] === raw) continue;
      scrolled.current[column.unit] = raw;
      const list = listRefs.current[column.unit];
      const element = list?.querySelector<HTMLElement>(`[data-value="${raw}"]`);
      if (!list || !element) continue;
      const padding = parseFloat(window.getComputedStyle(list).paddingTop) || 0;
      list.scrollTop = element.offsetTop - padding;
    }
  });

  const shownText = text(shown);
  const confirmDisabled = (committed !== null && pending === null) || isOutside(shown);

  const header = hideHeader ? undefined : <div className={styles.header}>{i18nHeader}</div>;
  const footer = hideFooter ? undefined : (
    <ConfirmationFooter
      requireConfirmation
      layout={columns.length <= 2 ? 'center' : 'end'}
      i18nConfirm={i18nConfirm}
      i18nCancel={i18nCancel}
      primaryActionDisabled={confirmDisabled}
      onConfirm={() => {
        setCurrent(shownText);
        setPending(null);
        onChange?.(shownText);
        onTimeSelect?.(shownText);
      }}
      onCancel={() => {
        setPending(null);
        onTimeChange?.(text(committed ?? now));
        onTimeCancel?.();
      }}
    />
  );

  return (
    <div id={id} className={cx(styles.timePicker, className)} style={style}>
      <DateTimeCard embedded={embedded} corners={corners} timePickerAppearance header={header} footer={footer}>
        <div className={styles.clock}>
          {columns.map((column, index) => {
            const tabStop = tabStopOf(column);
            const selected = rawOf(column.unit, shown);
            const nextUnit = columns[index + 1]?.unit;
            return (
              <div key={column.unit} className={styles.unit}>
                <div className={styles.column}>
                  <div className={styles.columnHeader} title={column.header} aria-hidden="true">
                    {column.header}
                  </div>
                  <div
                    ref={(node) => {
                      listRefs.current[column.unit] = node;
                    }}
                    role="listbox"
                    aria-label={column.header}
                    tabIndex={-1}
                    className={styles.list}
                    onKeyDown={(event) => onColumnKeyDown(event, column)}
                  >
                    {column.values.map((raw) => {
                      const disabled = !canSelect(column.unit, raw);
                      const isSelected = raw === selected;
                      return (
                        <button
                          key={raw}
                          type="button"
                          role="option"
                          data-value={raw}
                          aria-selected={isSelected}
                          aria-label={`${column.header}: ${raw}`}
                          disabled={disabled}
                          tabIndex={raw === tabStop ? 0 : -1}
                          className={cx(styles.cell, isSelected && styles.selected, disabled && styles.disabled)}
                          onClick={() => select(column.unit, raw)}
                          onFocus={() => setRemembered((prev) => (prev[column.unit] === raw ? prev : { ...prev, [column.unit]: raw }))}
                        >
                          {pad(column.unit, raw)}
                        </button>
                      );
                    })}
                    <div className={styles.listPadding} aria-hidden="true" />
                  </div>
                </div>
                {index < columns.length - 1 && (
                  <div className={styles.separator} aria-hidden="true">
                    {nextUnit === 'millisecond' ? '.' : ':'}
                  </div>
                )}
              </div>
            );
          })}
          {twelveHour && (
            <div className={styles.unit}>
              <div className={styles.separator} aria-hidden="true" />
              <div className={styles.column}>
                <div className={styles.columnHeader} title={`${am}/${pm}`} aria-hidden="true" />
                <div
                  ref={(node) => {
                    listRefs.current.meridiem = node;
                  }}
                  role="listbox"
                  aria-label={`${am}/${pm}`}
                  tabIndex={-1}
                  className={styles.list}
                  onKeyDown={onMeridiemKeyDown}
                >
                  {(['AM', 'PM'] as const).map((meridiem) => {
                    const isSelected = (meridiem === 'PM') === isPm;
                    const tabStop = (focusedMeridiem ?? (isPm ? 'PM' : 'AM')) === meridiem;
                    return (
                      <button
                        key={meridiem}
                        type="button"
                        role="option"
                        data-meridiem={meridiem}
                        aria-selected={isSelected}
                        tabIndex={tabStop ? 0 : -1}
                        className={cx(styles.cell, isSelected && styles.selected)}
                        onClick={() => setMeridiem(meridiem === 'PM')}
                        onFocus={() => setFocusedMeridiem(meridiem)}
                      >
                        {meridiem === 'AM' ? am : pm}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </DateTimeCard>
    </div>
  );
}
