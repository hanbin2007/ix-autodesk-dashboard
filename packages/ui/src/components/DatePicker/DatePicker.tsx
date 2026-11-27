import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode, UIEvent } from 'react';
import { cx } from '../../utils/cx';
import { useControllableState } from '../../utils/hooks';
import { Button } from '../Button/Button';
import { ConfirmationFooter, DateTimeCard } from '../DateTime/DateTimeCard';
import type { DateTimeCardCorners } from '../DateTime/DateTimeCard';
import { PickerPopup } from '../DateTime/PickerPopup';
import * as dt from '../DateTime/datetime';
import { Icon } from '../Icon/Icon';
import { IconButton } from '../IconButton/IconButton';
import styles from './DatePicker.module.css';

/** A date or a range, as text in the picker's `format`. */
export interface DateRange {
  /** The date, or the start of the range. */
  from?: string;
  /** The end of the range. Not used with `singleSelection`. */
  to?: string;
}

/** What the date picker reports (iX DateChangeEvent): the dates in `format` and as ISO dates. */
export interface DateChangeEvent extends DateRange {
  /** `from` as an ISO 8601 date (2026-07-05), whatever the format and locale. */
  isoFrom?: string;
  /** `to` as an ISO 8601 date. */
  isoTo?: string;
}

export interface DatePickerProps {
  /** The applied date or range, in `format` (controlled). With `singleSelection` only `from` is used. */
  value?: DateRange;
  /** The initial date or range (uncontrolled). */
  defaultValue?: DateRange;
  /**
   * Called when the applied selection changes: on every pick, or on Confirm with
   * `requireConfirmation`. A range reports its start date alone first.
   */
  onChange?: (event: DateChangeEvent) => void;
  /**
   * Every pick, also one not confirmed yet, and the restored selection on Cancel (iX dateChange).
   * `value` is the applied selection: update it from `onChange`, not from this.
   */
  onDateChange?: (event: DateChangeEvent) => void;
  /**
   * The selection was applied with Done or Confirm (iX dateSelect). With `singleSelection` and no
   * `requireConfirmation` there is no button: it is called on every pick.
   */
  onDateSelect?: (event: DateChangeEvent) => void;
  /** Cancel discarded the pending selection (iX dateCancel). */
  onDateCancel?: () => void;
  /** Date format of the values, as Luxon tokens (iX default `yyyy/LL/dd`). See DateTime/datetime.ts. */
  format?: string;
  /** Pick one date instead of a range. */
  singleSelection?: boolean;
  /** Earliest selectable date, in `format`. */
  minDate?: string;
  /** Latest selectable date, in `format`. */
  maxDate?: string;
  /**
   * Disables single days, e.g. plant holidays (an addition to iX, which only has min and max
   * dates). Called with each day at midnight; return true to disable it.
   */
  isDateDisabled?: (date: Date) => boolean;
  /** Locale for month and weekday names and for name tokens in `format` (e.g. `de`). Default: the browser's. */
  locale?: string;
  /** First column of the week: 0 Monday (default) to 6 Sunday, as in iX. */
  weekStartIndex?: number;
  /** Shows ISO week numbers before each row. */
  showWeekNumbers?: boolean;
  /** Picks wait for Confirm; Cancel discards them. */
  requireConfirmation?: boolean;
  /** Corner style of the card. */
  corners?: DateTimeCardCorners;
  /** Inside another surface (dropdown, date and time picker): no shadow and no Done button. */
  embedded?: boolean;
  /** The day marked as today (default: now). */
  today?: Date;
  /** Text of the Done button (range mode). */
  i18nDone?: string;
  /** Text of the Confirm button (`requireConfirmation`). */
  i18nConfirm?: string;
  /** Text of the Cancel button (`requireConfirmation`). */
  i18nCancel?: string;
  ariaLabelPreviousMonthButton?: string;
  ariaLabelNextMonthButton?: string;
  /** Accessible name of the month selector; the month shown is added to it. */
  ariaLabelMonthSelection?: string;
  /** Accessible name of the year selector; the year shown is added to it. */
  ariaLabelYearSelection?: string;
  id?: string;
  className?: string;
  style?: CSSProperties;
}

interface Selection {
  from?: Date;
  to?: Date;
}

const EMPTY_RANGE: DateRange = {};

function rangeKey(selection: Selection): string {
  return `${dt.toISODate(selection.from) ?? ''}|${dt.toISODate(selection.to) ?? ''}`;
}

/**
 * A calendar for picking a date or a range (iX ix-date-picker): month and year selectors, a
 * grid of days with today marked, optional week numbers, min and max dates, and Done or
 * Cancel and Confirm. Arrow keys move between days, Page Up and Page Down change the month
 * (with Shift the year), Home and End go to the start and end of the week.
 */
export function DatePicker({
  value,
  defaultValue,
  onChange,
  onDateChange,
  onDateSelect,
  onDateCancel,
  format = 'yyyy/LL/dd',
  singleSelection = false,
  minDate,
  maxDate,
  isDateDisabled,
  locale,
  weekStartIndex = 0,
  showWeekNumbers = false,
  requireConfirmation = false,
  corners = 'rounded',
  embedded = false,
  today,
  i18nDone = 'Done',
  i18nConfirm = 'Confirm',
  i18nCancel = 'Cancel',
  ariaLabelPreviousMonthButton = 'Change calendar view to previous month',
  ariaLabelNextMonthButton = 'Change calendar view to next month',
  ariaLabelMonthSelection = 'Select month',
  ariaLabelYearSelection = 'Select year',
  id,
  className,
  style,
}: DatePickerProps) {
  const [current, setCurrent] = useControllableState<DateRange>(value, defaultValue ?? EMPTY_RANGE);
  const parse = (text?: string) => (text ? (dt.parseDate(text, format, locale) ?? undefined) : undefined);
  const committed = useMemo<Selection>(
    () => ({ from: parse(current.from), to: singleSelection ? undefined : parse(current.to) }),
    // parse reads format and locale
    [current.from, current.to, format, locale, singleSelection],
  );
  const min = useMemo(() => parse(minDate), [minDate, format, locale]);
  const max = useMemo(() => parse(maxDate), [maxDate, format, locale]);
  const now = today ?? new Date();

  const committedKey = rangeKey(committed);
  const [pending, setPending] = useState<Selection | null>(null);
  const [month, setMonth] = useState(() => dt.startOfMonth(committed.from ?? committed.to ?? now));
  // Done compares against the selection at load, at the last Done and at the last outside change.
  const [baseline, setBaseline] = useState(committedKey);
  // The selection this picker reported last, to tell an echo of a pick from an outside change.
  const [emittedKey, setEmittedKey] = useState<string | null>(null);
  const [seenKey, setSeenKey] = useState(committedKey);
  if (seenKey !== committedKey) {
    setSeenKey(committedKey);
    if (committedKey === emittedKey) {
      setEmittedKey(null);
    } else {
      // Changed from outside: drop a pending pick and show the new date.
      setPending(null);
      setBaseline(committedKey);
      const target = committed.from ?? committed.to;
      if (target) setMonth(dt.startOfMonth(target));
    }
  }

  const shown = pending ?? committed;

  const toEvent = (selection: Selection): DateChangeEvent => ({
    from: selection.from ? dt.formatDate(selection.from, format, locale) : undefined,
    to: !singleSelection && selection.to ? dt.formatDate(selection.to, format, locale) : undefined,
    isoFrom: dt.toISODate(selection.from),
    isoTo: singleSelection ? undefined : dt.toISODate(selection.to),
  });

  const commit = (selection: Selection) => {
    const event = toEvent(selection);
    setEmittedKey(rangeKey(selection));
    setCurrent({ from: event.from, to: event.to });
    onChange?.(event);
  };

  const pick = (selection: Selection) => {
    if (requireConfirmation) setPending(rangeKey(selection) === committedKey ? null : selection);
    else commit(selection);
    const event = toEvent(selection);
    onDateChange?.(event);
    if (singleSelection && !requireConfirmation && !embedded) onDateSelect?.(event);
  };

  const incomplete = (selection: Selection) => !singleSelection && !!selection.from && !selection.to;
  // A day can become unselectable after it was picked (new limits): it is not applied then.
  const unselectable = (selection: Selection) =>
    [selection.from, selection.to].some(
      (date) => !!date && (!dt.isDayWithinRange(date, min, max) || !!isDateDisabled?.(dt.startOfDay(date))),
    );
  const showFooter = requireConfirmation || !(singleSelection || embedded);
  const primaryDisabled = requireConfirmation
    ? !pending || incomplete(pending) || unselectable(pending)
    : incomplete(committed) || committedKey === baseline || unselectable(committed);

  return (
    <div id={id} className={cx(styles.datePicker, className)} style={style}>
      <Calendar
        month={month}
        onMonthChange={setMonth}
        from={shown.from}
        to={singleSelection ? undefined : shown.to}
        singleSelection={singleSelection}
        min={min}
        max={max}
        isDateDisabled={isDateDisabled}
        locale={locale}
        weekStart={dt.weekStartFrom(weekStartIndex)}
        showWeekNumbers={showWeekNumbers}
        today={now}
        onPick={pick}
        corners={corners}
        embedded={embedded}
        ariaLabelPreviousMonthButton={ariaLabelPreviousMonthButton}
        ariaLabelNextMonthButton={ariaLabelNextMonthButton}
        ariaLabelMonthSelection={ariaLabelMonthSelection}
        ariaLabelYearSelection={ariaLabelYearSelection}
      >
        {showFooter && (
          <ConfirmationFooter
            className={styles.footer}
            requireConfirmation={requireConfirmation}
            i18nDone={i18nDone}
            i18nConfirm={i18nConfirm}
            i18nCancel={i18nCancel}
            primaryActionDisabled={primaryDisabled}
            onDone={() => {
              setBaseline(committedKey);
              onDateSelect?.(toEvent(committed));
            }}
            onConfirm={() => {
              if (!pending || primaryDisabled) return;
              commit(pending);
              setPending(null);
              onDateSelect?.(toEvent(pending));
            }}
            onCancel={() => {
              if (pending) {
                setPending(null);
                onDateChange?.(toEvent(committed));
                if (committed.from) setMonth(dt.startOfMonth(committed.from));
              }
              onDateCancel?.();
            }}
          />
        )}
      </Calendar>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Calendar: header and day grid                                                               */
/* ------------------------------------------------------------------------------------------ */

interface CalendarProps {
  month: Date;
  onMonthChange: (month: Date) => void;
  from?: Date;
  to?: Date;
  singleSelection: boolean;
  min?: Date;
  max?: Date;
  isDateDisabled?: (date: Date) => boolean;
  locale?: string;
  weekStart: number;
  showWeekNumbers: boolean;
  today: Date;
  onPick: (selection: Selection) => void;
  corners: DateTimeCardCorners;
  embedded: boolean;
  ariaLabelPreviousMonthButton: string;
  ariaLabelNextMonthButton: string;
  ariaLabelMonthSelection: string;
  ariaLabelYearSelection: string;
  children?: ReactNode;
}

/** Years shown around the current one when the year list opens (iX: 101 each way). */
const YEAR_SPAN = 101;
/** Years added when the year list is scrolled or arrowed past an end (iX). */
const YEAR_EXTENSION = 5;

function Calendar({
  month,
  onMonthChange,
  from,
  to,
  singleSelection,
  min,
  max,
  isDateDisabled,
  locale,
  weekStart,
  showWeekNumbers,
  today,
  onPick,
  corners,
  embedded,
  ariaLabelPreviousMonthButton,
  ariaLabelNextMonthButton,
  ariaLabelMonthSelection,
  ariaLabelYearSelection,
  children,
}: CalendarProps) {
  const gridRef = useRef<HTMLDivElement>(null);
  const [focusedDay, setFocusedDay] = useState<number | null>(null);
  const focusAfterRender = useRef(false);
  const [years, setYears] = useState<{ start: number; end: number } | null>(null);

  const year = month.getFullYear();
  const monthNumber = month.getMonth() + 1;
  const length = dt.daysInMonth(year, monthNumber);
  const monthLabel = dt.monthNames(locale)[monthNumber - 1]!;
  const rows = useMemo(() => dt.calendarRows(month, weekStart), [month, weekStart]);
  const dayNames = dt.weekdayNamesFrom(weekStart, locale);
  const dayLabels = dt.weekdayLabelsFrom(weekStart, locale);

  const dateOf = (day: number) => dt.makeDate(year, monthNumber, day);
  const dayInMonth = (date?: Date) => (date && dt.isSameMonth(date, month) ? date.getDate() : undefined);
  const selectedDays = [dayInMonth(from), dayInMonth(to)].filter((day): day is number => day !== undefined);
  // Tab lands on the selected day, else today, else the 1st (iX).
  const defaultDay = selectedDays.length ? Math.min(...selectedDays) : (dayInMonth(today) ?? 1);
  const tabStop = Math.min(focusedDay ?? defaultDay, length);

  useEffect(() => {
    if (!focusAfterRender.current) return;
    focusAfterRender.current = false;
    gridRef.current?.querySelector<HTMLElement>(`[data-day="${tabStop}"]`)?.focus();
  });

  const showMonth = (next: Date) => {
    onMonthChange(dt.startOfMonth(next));
    setFocusedDay(null);
  };

  const moveFocus = (date: Date) => {
    if (!dt.isSameMonth(date, month)) onMonthChange(dt.startOfMonth(date));
    setFocusedDay(date.getDate());
    focusAfterRender.current = true;
  };

  const isDisabled = (date: Date) => !dt.isDayWithinRange(date, min, max) || !!isDateDisabled?.(date);

  const select = (day: number) => {
    const date = dateOf(day);
    if (isDisabled(date)) return;
    if (singleSelection || (from && to) || !from) onPick({ from: date });
    else if (dt.compareDays(date, from) < 0) onPick({ from: date, to: from });
    else onPick({ from, to: date });
  };

  const onGridKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const day = Number((event.target as HTMLElement).dataset.day);
    if (!day) return;
    const date = dateOf(day);
    const row = rows.find((r) => r.days.includes(day));
    switch (event.key) {
      case 'ArrowLeft':
        moveFocus(dt.addDays(date, -1));
        break;
      case 'ArrowRight':
        moveFocus(dt.addDays(date, 1));
        break;
      case 'ArrowUp':
        moveFocus(dt.addDays(date, -7));
        break;
      case 'ArrowDown':
        moveFocus(dt.addDays(date, 7));
        break;
      case 'PageUp':
      case 'PageDown': {
        const step = (event.key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1);
        moveFocus(dt.dayOfMonth(dt.addMonths(month, step), day));
        break;
      }
      case 'Home':
        moveFocus(dateOf(row?.days.find((d) => d !== undefined) ?? day));
        break;
      case 'End':
        moveFocus(dateOf([...(row?.days ?? [])].reverse().find((d) => d !== undefined) ?? day));
        break;
      case 'Enter':
      case ' ':
        select(day);
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  const monthOptions = dt.monthNames(locale).map((name, index) => ({
    value: index + 1,
    label: name,
    disabled: !dt.isMonthWithinRange(dt.makeDate(year, index + 1, 1), min, max),
  }));
  const yearOptions = years
    ? Array.from({ length: years.end - years.start + 1 }, (_, index) => {
        const value = years.start + index;
        return { value, label: String(value), disabled: !dt.isYearWithinRange(value, min, max) };
      })
    : [];

  const header = (
    <div className={styles.header}>
      <IconButton
        icon="chevron-left-small"
        variant="tertiary"
        label={ariaLabelPreviousMonthButton}
        noTooltip
        onClick={() => showMonth(dt.addMonths(month, -1))}
      />
      <div className={styles.selector}>
        <ListDropdown
          label={monthLabel}
          ariaLabel={ariaLabelMonthSelection}
          options={monthOptions}
          selected={monthNumber}
          capitalize
          onSelect={(value) => showMonth(dt.makeDate(year, value, 1))}
        />
        <ListDropdown
          label={String(year)}
          ariaLabel={ariaLabelYearSelection}
          options={yearOptions}
          selected={year}
          onOpenChange={(open) => setYears(open ? { start: year - YEAR_SPAN, end: year + YEAR_SPAN } : null)}
          onExtend={(direction) => {
            // No point growing the list past the min or max year.
            const edge = years && (direction < 0 ? years.start - 1 : years.end + 1);
            if (edge === null || !dt.isYearWithinRange(edge, min, max)) return;
            setYears((range) =>
              range && (direction < 0
                ? { start: range.start - YEAR_EXTENSION, end: range.end }
                : { start: range.start, end: range.end + YEAR_EXTENSION }),
            );
          }}
          onSelect={(value) => showMonth(dt.makeDate(value, monthNumber, 1))}
        />
      </div>
      <IconButton
        icon="chevron-right-small"
        variant="tertiary"
        label={ariaLabelNextMonthButton}
        noTooltip
        onClick={() => showMonth(dt.addMonths(month, 1))}
      />
    </div>
  );

  const isSame = (a: Date | undefined, date: Date) => !!a && dt.compareDays(a, date) === 0;

  return (
    <DateTimeCard corners={corners} embedded={embedded} header={header}>
      <div
        ref={gridRef}
        role="grid"
        aria-label={`${monthLabel} ${year}`}
        className={cx(styles.grid, showWeekNumbers && styles.gridWeekNumbers)}
        onKeyDown={onGridKeyDown}
      >
        <div role="row">
          {showWeekNumbers && <div role="columnheader" className={cx(styles.item, styles.weekDay)} />}
          {dayNames.map((name, column) => (
            <div key={name} role="columnheader" aria-label={name} className={cx(styles.item, styles.weekDay)}>
              <div className={styles.overflow} aria-hidden="true">
                {dayLabels[column]}
              </div>
            </div>
          ))}
        </div>
        {rows.map((row, rowIndex) => (
          <div key={`${row.weekNumber}-${rowIndex}`} role="row">
            {showWeekNumbers && (
              <div role="rowheader" className={cx(styles.item, styles.weekNumber)}>
                {row.weekNumber}
              </div>
            )}
            {row.days.map((day, column) => {
              if (day === undefined) return <div key={`blank-${column}`} role="gridcell" />;
              const date = dateOf(day);
              const selected = isSame(from, date) || isSame(to, date);
              const inRange = !!from && !!to && dt.compareDays(date, from) > 0 && dt.compareDays(date, to) < 0;
              const isToday = isSame(today, date);
              const disabled = isDisabled(date);
              return (
                <div
                  key={day}
                  role="gridcell"
                  data-day={day}
                  tabIndex={day === tabStop ? 0 : -1}
                  aria-selected={selected}
                  aria-disabled={disabled || undefined}
                  aria-current={isToday ? 'date' : undefined}
                  aria-label={`${day} ${monthLabel} ${year}`}
                  className={cx(
                    styles.item,
                    isToday && styles.today,
                    selected && styles.selected,
                    inRange && styles.range,
                    disabled && styles.disabled,
                  )}
                  onClick={() => select(day)}
                  onFocus={() => setFocusedDay(day)}
                >
                  {day}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {children}
    </DateTimeCard>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Month and year selector: a tertiary button with a list of choices                           */
/* ------------------------------------------------------------------------------------------ */

interface ListOption {
  value: number;
  label: string;
  disabled?: boolean;
}

interface ListDropdownProps {
  /** Visible label: the month or year shown. */
  label: string;
  /** What the button does, e.g. "Select month". */
  ariaLabel: string;
  options: ListOption[];
  selected: number;
  onSelect: (value: number) => void;
  onOpenChange?: (open: boolean) => void;
  /** Lets the list grow past its ends when scrolled or arrowed there (the year list). */
  onExtend?: (direction: -1 | 1) => void;
  capitalize?: boolean;
}

function ListDropdown({
  label,
  ariaLabel,
  options,
  selected,
  onSelect,
  onOpenChange,
  onExtend,
  capitalize,
}: ListDropdownProps) {
  const listId = useId();
  const [open, setOpenState] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const focusAfterRender = useRef<number | null>(null);
  const scrollAnchor = useRef<{ value: number; top: number } | null>(null);

  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };
  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  };
  const optionElement = (value: number) =>
    listRef.current?.querySelector<HTMLElement>(`[data-value="${value}"]`) ?? null;

  /** Focuses an option and scrolls the list (only the list) so it is visible. */
  const focusOption = (element: HTMLElement) => {
    element.focus({ preventScroll: true });
    const list = listRef.current;
    if (!list) return;
    const listRect = list.getBoundingClientRect();
    const rect = element.getBoundingClientRect();
    if (rect.top < listRect.top) list.scrollTop -= listRect.top - rect.top;
    else if (rect.bottom > listRect.bottom) list.scrollTop += rect.bottom - listRect.bottom;
  };

  // After the list grew at the top, keep what was on screen in place; then focus a waiting option.
  useLayoutEffect(() => {
    const list = listRef.current;
    const anchor = scrollAnchor.current;
    if (list && anchor) {
      scrollAnchor.current = null;
      const element = optionElement(anchor.value);
      if (element) list.scrollTop += element.getBoundingClientRect().top - anchor.top;
    }
    if (focusAfterRender.current !== null) {
      const element = optionElement(focusAfterRender.current);
      focusAfterRender.current = null;
      if (element && element.getAttribute('aria-disabled') !== 'true') focusOption(element);
    }
  });

  const extend = (direction: -1 | 1) => {
    if (!onExtend) return;
    const first = options[0];
    const element = first && optionElement(first.value);
    if (direction < 0 && first && element) scrollAnchor.current = { value: first.value, top: element.getBoundingClientRect().top };
    onExtend(direction);
  };

  const choose = (option: ListOption) => {
    if (option.disabled) return;
    onSelect(option.value);
    close(true);
  };

  const onListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const enabled = options.filter((option) => !option.disabled);
    const active = Number((document.activeElement as HTMLElement | null)?.dataset.value);
    const focusValue = (value: number | undefined) => {
      const element = value === undefined ? null : optionElement(value);
      if (element) focusOption(element);
    };
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        // Walk the whole list (focus may sit on a disabled option), skipping disabled ones.
        const direction = event.key === 'ArrowDown' ? 1 : -1;
        let index = options.findIndex((option) => option.value === active);
        if (index === -1) index = direction > 0 ? -1 : options.length;
        let next: ListOption | undefined;
        for (let step = 0; step < options.length; step++) {
          index += direction;
          if (index < 0 || index >= options.length) {
            if (onExtend) break;
            index = (index + options.length) % options.length;
          }
          const option = options[index];
          if (option && !option.disabled) {
            next = option;
            break;
          }
        }
        if (next) focusValue(next.value);
        else if (onExtend && (index < 0 || index >= options.length)) {
          const edge = options[direction > 0 ? options.length - 1 : 0];
          if (edge) {
            focusAfterRender.current = edge.value + direction;
            extend(direction);
          }
        }
        break;
      }
      case 'Home':
        focusValue(enabled[0]?.value);
        break;
      case 'End':
        focusValue(enabled[enabled.length - 1]?.value);
        break;
      case 'Enter':
      case ' ': {
        const option = options.find((o) => o.value === active);
        if (option) choose(option);
        break;
      }
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
  };

  const onListScroll = (event: UIEvent<HTMLDivElement>) => {
    if (!onExtend) return;
    const list = event.currentTarget;
    const itemHeight = (list.firstElementChild as HTMLElement | null)?.offsetHeight || 40;
    if (list.scrollTop < itemHeight * 2) extend(-1);
    else if (list.scrollHeight - list.scrollTop - list.clientHeight < itemHeight * 2) extend(1);
  };

  return (
    <>
      <Button
        ref={buttonRef}
        variant="tertiary"
        className={styles.selectorButton}
        style={
          {
            '--ix-button--min-width': '0px',
            '--ix-button--padding': 'var(--ix-date-picker-year-selector-button--padding)',
          } as CSSProperties
        }
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`${label}, ${ariaLabel}`}
        onClick={() => setOpen(!open)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!open) setOpen(true);
          }
        }}
      >
        <span className={styles.selectorLabel}>{label}</span>
      </Button>
      <PickerPopup
        open={open}
        anchorRef={buttonRef}
        ownerRefs={[buttonRef]}
        trapFocus={false}
        scroll={false}
        onClose={(reason) => close(reason === 'escape' || reason === 'tab')}
        autoFocus={() => {
          // iX focuses the checked item and scrolls it into the middle of the list.
          const list = listRef.current;
          const checked = optionElement(selected);
          if (list && checked) {
            list.scrollTop +=
              checked.getBoundingClientRect().top -
              list.getBoundingClientRect().top -
              (list.clientHeight - checked.offsetHeight) / 2;
          }
          if (checked && checked.getAttribute('aria-disabled') !== 'true') return checked;
          // The shown year or month is out of range: start on the nearest one that can be picked.
          const nearest = [...options]
            .filter((option) => !option.disabled)
            .sort((a, b) => Math.abs(a.value - selected) - Math.abs(b.value - selected))[0];
          return (nearest && optionElement(nearest.value)) ?? checked ?? list;
        }}
      >
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={ariaLabel}
          className={styles.list}
          onKeyDown={onListKeyDown}
          onScroll={onListScroll}
        >
          {options.map((option) => {
            const checked = option.value === selected;
            return (
              <div
                key={option.value}
                role="option"
                data-value={option.value}
                tabIndex={-1}
                aria-selected={checked}
                aria-disabled={option.disabled || undefined}
                className={cx(styles.option, option.disabled && styles.optionDisabled)}
                onClick={() => choose(option)}
              >
                <span className={styles.check} aria-hidden="true">
                  {checked && <Icon name="single-check" size="sm" />}
                </span>
                <span className={cx(styles.optionLabel, capitalize && styles.monthLabel)}>{option.label}</span>
              </div>
            );
          })}
        </div>
      </PickerPopup>
    </>
  );
}
