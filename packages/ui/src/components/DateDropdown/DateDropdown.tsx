import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { cx } from '../../utils/cx';
import { useControllableState, useLatest } from '../../utils/hooks';
import { Button } from '../Button/Button';
import type { ButtonVariant } from '../Button/Button';
import { DatePicker } from '../DatePicker/DatePicker';
import { ConfirmationFooter } from '../DateTime/DateTimeCard';
import { PickerPopup } from '../DateTime/PickerPopup';
import * as dt from '../DateTime/datetime';
import styles from './DateDropdown.module.css';

/** A preset range in the dropdown's list, e.g. "Last 7 days" (iX DateDropdownOption). */
export interface DateRangeOption {
  /** Unique id; also the `value.id` that selects it. */
  id: string;
  label: string;
  /** Start date, in `format`. */
  from?: string;
  /** End date, in `format`. */
  to?: string;
}

/** The applied range: a preset by `id`, or `id: 'custom'` with `from` and `to` in `format`. */
export interface DateDropdownValue {
  id?: string;
  from?: string;
  to?: string;
}

/** What the date dropdown reports (iX DateRangeChangeEvent). */
export interface DateRangeChangeEvent {
  /** The preset id, or 'custom'. */
  id: string;
  /** The preset's label. */
  label?: string;
  from?: string;
  to?: string;
  isoFrom?: string;
  isoTo?: string;
}

export interface DateDropdownProps {
  /** The applied range (controlled). A preset id wins over `from` and `to` (iX dateRangeId). */
  value?: DateDropdownValue;
  /** The initial range (uncontrolled). */
  defaultValue?: DateDropdownValue;
  /**
   * A changed range was applied (iX dateSelect): a preset or a complete range is picked, or
   * Confirm with `requireConfirmation`.
   */
  onChange?: (event: DateRangeChangeEvent) => void;
  /**
   * Every pick, also one not applied yet, and the restored range when one is discarded (iX
   * dateRangeChange). `value` is the applied range: update it from `onChange`, not from this.
   */
  onDateRangeChange?: (event: DateRangeChangeEvent) => void;
  /** The preset ranges, listed beside the calendar when there are two or more. */
  dateRangeOptions?: DateRangeOption[];
  /** Date format of the values (iX default `yyyy/LL/dd`). */
  format?: string;
  /** Format of the dates on the button; defaults to `format`. */
  displayFormat?: string;
  /** Pick one date instead of a range. */
  singleSelection?: boolean;
  minDate?: string;
  maxDate?: string;
  /** Disables single days in the calendar (an addition to iX). */
  isDateDisabled?: (date: Date) => boolean;
  locale?: string;
  /** First column of the week: 0 Monday (default) to 6 Sunday. */
  weekStartIndex?: number;
  showWeekNumbers?: boolean;
  /** Button variant (iX default primary). */
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  /** A picked range waits for Confirm; the button keeps the applied range until then. */
  requireConfirmation?: boolean;
  i18nConfirm?: string;
  i18nCancel?: string;
  /** Button text when no range is set. */
  i18nNoRange?: string;
  /** The day marked as today (default: now). */
  today?: Date;
  /** Accessible name of the button, when the dates alone don't say what they are for. */
  'aria-label'?: string;
  id?: string;
  className?: string;
  style?: CSSProperties;
}

interface Range {
  id: string;
  from?: string;
  to?: string;
}

const CUSTOM = 'custom';
const NO_OPTIONS: DateRangeOption[] = [];

function sameRange(a: Range, b: Range): boolean {
  return a.id === b.id && (a.from || '') === (b.from || '') && (a.to || '') === (b.to || '');
}

/**
 * A button that shows a date range and opens a dropdown to change it (iX ix-date-dropdown):
 * preset ranges such as "Last 7 days" and a calendar for a custom range, applied at once or
 * with Confirm.
 */
export function DateDropdown({
  value,
  defaultValue,
  onChange,
  onDateRangeChange,
  dateRangeOptions = NO_OPTIONS,
  format = 'yyyy/LL/dd',
  displayFormat,
  singleSelection = false,
  minDate,
  maxDate,
  isDateDisabled,
  locale,
  weekStartIndex = 0,
  showWeekNumbers = false,
  variant = 'primary',
  loading = false,
  disabled = false,
  requireConfirmation = false,
  i18nConfirm = 'Confirm',
  i18nCancel = 'Cancel',
  i18nNoRange = 'No range set',
  today,
  'aria-label': ariaLabel,
  id,
  className,
  style,
}: DateDropdownProps) {
  const popupId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useControllableState<DateDropdownValue>(value, defaultValue ?? { id: CUSTOM });
  const findOption = (optionId?: string) => dateRangeOptions.find((option) => option.id === optionId);
  const preset = findOption(current.id);
  const committed: Range = preset
    ? { id: preset.id, from: preset.from, to: preset.to }
    : { id: CUSTOM, from: current.from, to: current.to };
  const [pending, setPending] = useState<Range | null>(null);

  // A new value from outside drops a pending pick, unless it only echoes it back.
  const committedKey = `${committed.id}|${committed.from ?? ''}|${committed.to ?? ''}`;
  const [seenKey, setSeenKey] = useState(committedKey);
  if (seenKey !== committedKey) {
    setSeenKey(committedKey);
    if (pending && !sameRange(pending, committed)) setPending(null);
  }
  const shown = pending ?? committed;

  const toEvent = (range: Range): DateRangeChangeEvent => {
    const parse = (text?: string) => (text ? dt.parseDate(text, format, locale) : null);
    return {
      id: range.id,
      label: findOption(range.id)?.label,
      from: range.from,
      to: range.to,
      isoFrom: dt.toISODate(parse(range.from)),
      isoTo: dt.toISODate(parse(range.to)),
    };
  };
  const incomplete = (range: Range) => !singleSelection && !!range.from && !range.to;
  /**
   * An addition to iX: the calendar only offers days within the limits, but `minDate`, `maxDate`
   * or `isDateDisabled` can change while a pick waits for Confirm. A custom range whose ends are
   * no longer allowed can't be confirmed. Presets are the app's own ranges and are not checked.
   */
  const withinLimits = (range: Range) => {
    if (range.id !== CUSTOM) return true;
    const parse = (text?: string) => (text ? dt.parseDate(text, format, locale) : null);
    const min = parse(minDate);
    const max = parse(maxDate);
    return [range.from, range.to].every((text) => {
      if (!text) return true;
      const date = parse(text);
      return !!date && dt.isDayWithinRange(date, min, max) && !isDateDisabled?.(dt.startOfDay(date));
    });
  };

  const hide = (refocus: boolean) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus({ preventScroll: true });
  };
  /** Closes and discards a pending pick, reporting the applied range again. */
  const dismiss = (refocus: boolean) => {
    if (pending) {
      setPending(null);
      onDateRangeChange?.(toEvent(committed));
    }
    hide(refocus);
  };
  const commit = (range: Range) => {
    setPending(null);
    if (sameRange(range, committed)) return;
    setCurrent({ id: range.id, from: range.from, to: range.to });
    onChange?.(toEvent(range));
  };
  const pick = (range: Range) => {
    setPending(sameRange(range, committed) ? null : range);
    onDateRangeChange?.(toEvent(range));
    // A range with only a start date waits for its end date.
    if (requireConfirmation || incomplete(range)) return;
    commit(range);
    hide(true);
  };

  // Disabling closes the dropdown like Cancel: a pending pick is discarded and reported.
  const dismissRef = useLatest(dismiss);
  useEffect(() => {
    if (disabled) dismissRef.current(false);
  }, [disabled, dismissRef]);

  const display = (text: string) => {
    if (!displayFormat || displayFormat === format) return text;
    const date = dt.parseDate(text, format, locale);
    return date ? dt.formatDate(date, displayFormat, locale) : text;
  };
  // Without confirmation the label also shows a start date waiting for its end.
  const labelRange = requireConfirmation ? committed : shown;
  let label = i18nNoRange;
  if (labelRange.from) {
    label = display(labelRange.from);
    if (labelRange.to && labelRange.to !== labelRange.from) label += ` - ${display(labelRange.to)}`;
    else if (!labelRange.to && labelRange === pending && incomplete(labelRange)) label += ' - ';
  }

  return (
    <div id={id} className={cx(styles.dateDropdown, className)} style={style}>
      <Button
        ref={triggerRef}
        variant={variant}
        icon="history"
        loading={loading}
        disabled={disabled}
        aria-label={ariaLabel ? `${ariaLabel}: ${label}` : undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popupId : undefined}
        onClick={() => (open ? dismiss(false) : setOpen(true))}
      >
        {label}
      </Button>
      <PickerPopup
        open={open}
        id={popupId}
        anchorRef={triggerRef}
        ownerRefs={[triggerRef]}
        flush
        role="dialog"
        aria-label={ariaLabel ?? label}
        autoFocus={(popup) =>
          popup.querySelector<HTMLElement>('[role="gridcell"][tabindex="0"]') ??
          popup.querySelector<HTMLElement>('button')
        }
        onClose={(reason) => dismiss(reason === 'escape')}
      >
        <div className={cx(styles.container, requireConfirmation && styles.hasFooter)}>
          {dateRangeOptions.length > 1 && (
            <div className={styles.quickSelection} role="group" aria-label={ariaLabel ?? label}>
              {dateRangeOptions.map((option) => (
                <Button
                  key={option.id}
                  variant="subtle-tertiary"
                  alignment="start"
                  fullWidth
                  pressed={shown.id === option.id}
                  className={styles.preset}
                  style={{ '--ix-button--min-width': 'var(--ix-date-dropdown-button--min-width)' } as CSSProperties}
                  aria-label={
                    option.from && option.to ? `${option.label}: ${option.from} to ${option.to}` : undefined
                  }
                  onClick={() => pick({ id: option.id, from: option.from, to: option.to })}
                >
                  {option.label}
                </Button>
              ))}
            </div>
          )}
          <div className={styles.pickerWrapper}>
            <DatePicker
              className={styles.picker}
              embedded
              value={{ from: shown.from, to: shown.to }}
              onDateChange={(event) => pick({ id: CUSTOM, from: event.from, to: event.to })}
              format={format}
              singleSelection={singleSelection}
              minDate={minDate}
              maxDate={maxDate}
              isDateDisabled={isDateDisabled}
              locale={locale}
              weekStartIndex={weekStartIndex}
              showWeekNumbers={showWeekNumbers}
              today={today}
            />
            {requireConfirmation && (
              <ConfirmationFooter
                className={styles.pullRight}
                requireConfirmation
                i18nConfirm={i18nConfirm}
                i18nCancel={i18nCancel}
                primaryActionDisabled={!pending || incomplete(pending) || !withinLimits(pending)}
                onConfirm={() => {
                  // Checked again on commit, not only when the button was drawn.
                  if (pending && !withinLimits(pending)) return;
                  if (pending) commit(pending);
                  hide(true);
                }}
                onCancel={() => dismiss(true)}
              />
            )}
          </div>
        </div>
      </PickerPopup>
    </div>
  );
}
