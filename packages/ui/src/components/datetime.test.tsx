import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { DateDropdown } from './DateDropdown/DateDropdown';
import type { DateRangeOption } from './DateDropdown/DateDropdown';
import { DateInput } from './DateInput/DateInput';
import { DatetimeInput } from './DateInput/DatetimeInput';
import { TimeInput } from './DateInput/TimeInput';
import { DatePicker } from './DatePicker/DatePicker';
import * as dt from './DateTime/datetime';
import { DatetimePicker } from './DatetimePicker/DatetimePicker';
import { TimePicker } from './TimePicker/TimePicker';

/** Thursday, 26 November 2026. */
const today = new Date(2026, 10, 26);

const day = (label: string) => screen.getByRole('gridcell', { name: label });

describe('date and time format', () => {
  it('formats and parses Luxon-style patterns', () => {
    const date = new Date(2026, 6, 5, 13, 7, 4, 9);
    expect(dt.formatDate(date, 'yyyy/LL/dd', 'en')).toBe('2026/07/05');
    expect(dt.formatDate(date, 'd.M.yy', 'en')).toBe('5.7.26');
    expect(dt.formatDate(date, 'LLL d, yyyy', 'en')).toBe('Jul 5, 2026');
    expect(dt.formatDate(date, 'TT', 'en')).toBe('13:07:04');
    expect(dt.formatDate(date, 'hh:mm a', 'en')).toBe('01:07 PM');
    expect(dt.formatDate(date, "yyyy-LL-dd'T'HH:mm:ss.SSS", 'en')).toBe('2026-07-05T13:07:04.009');

    expect(dt.parseDate('2026/07/05', 'yyyy/LL/dd', 'en')).toEqual(new Date(2026, 6, 5));
    expect(dt.parseDate('jul 5, 2026', 'LLL d, yyyy', 'en')).toEqual(new Date(2026, 6, 5));
    expect(dt.timeOf(dt.parseDate('07:30 PM', 'hh:mm a', 'en')!)).toEqual({
      hour: 19,
      minute: 30,
      second: 0,
      millisecond: 0,
    });
    expect(dt.parseTime('12:15 AM', 'h:mm a', 'en')?.hour).toBe(0);
  });

  it('rejects text that does not match or names a day that does not exist', () => {
    expect(dt.parseDate('2026/02/30', 'yyyy/LL/dd')).toBeNull();
    expect(dt.parseDate('2026/13/01', 'yyyy/LL/dd')).toBeNull();
    expect(dt.parseDate('2026/7/5', 'yyyy/LL/dd')).toBeNull();
    expect(dt.parseDate('2026/07/05 extra', 'yyyy/LL/dd')).toBeNull();
    expect(dt.parseTime('24:00:00', 'HH:mm:ss')).toBeNull();
    expect(dt.parseDate('2028/02/29', 'yyyy/LL/dd')).toEqual(new Date(2028, 1, 29));
  });

  it('uses the form of a month name that fits the token, and reads longer years for yy', () => {
    const date = new Date(2026, 6, 5);
    expect(dt.formatDate(date, 'd MMMM yyyy', 'ru')).toBe('5 июля 2026');
    expect(dt.formatDate(date, 'LLLL', 'ru')).toBe('июль');
    expect(dt.parseDate('5 июля 2026', 'd MMMM yyyy', 'ru')).toEqual(date);
    expect(dt.parseDate('5 июль 2026', 'd MMMM yyyy', 'ru')).toEqual(date);
    expect(dt.parseDate('05.07.26', 'dd.LL.yy')).toEqual(date);
    expect(dt.parseDate('05.07.2026', 'dd.LL.yy')).toEqual(date);
    expect(dt.parseDate('05.07.70', 'dd.LL.yy')?.getFullYear()).toBe(1970);
  });

  it('reads times without a day and keeps years below 100 literal', () => {
    expect(dt.parseTime('02:30', 'HH:mm')).toEqual({ hour: 2, minute: 30, second: 0, millisecond: 0 });
    expect(dt.formatTime({ hour: 2, minute: 30, second: 0, millisecond: 0 }, 'HH:mm')).toBe('02:30');
    expect(dt.daysInMonth(0, 2)).toBe(29);
    expect(dt.daysInMonth(100, 2)).toBe(28);
    expect(dt.parseDate('0000/02/29', 'yyyy/LL/dd')?.getFullYear()).toBe(0);
    const week = dt.isoWeekNumber(dt.makeDate(100, 1, 1));
    expect(week).toBeGreaterThanOrEqual(1);
    expect(week).toBeLessThanOrEqual(53);
    expect(dt.parseDate('2026 W99', "yyyy 'W'WW")).toBeNull();
  });

  it('builds calendar rows with ISO week numbers', () => {
    const november = dt.calendarRows(new Date(2026, 10, 1));
    expect(november.map((row) => row.weekNumber)).toEqual([44, 45, 46, 47, 48, 49]);
    expect(november[0]!.days).toEqual([undefined, undefined, undefined, undefined, undefined, undefined, 1]);
    // Sunday first: 1 November 2026 is a Sunday.
    expect(dt.calendarRows(new Date(2026, 10, 1), 6)[0]!.days[0]).toBe(1);
    expect(dt.calendarRows(new Date(2026, 11, 1)).at(-1)!.weekNumber).toBe(53);
  });

  describe('in a zone with daylight saving', () => {
    // Run in Los Angeles whatever the machine's zone (Node applies a new TZ at once), and skip
    // if this runtime can't switch zones.
    const original = process.env.TZ;
    beforeAll(() => {
      process.env.TZ = 'America/Los_Angeles';
    });
    afterAll(() => {
      if (original === undefined) delete process.env.TZ;
      else process.env.TZ = original;
    });

    /** 02:30 on the spring-forward night of 2027 doesn't exist there: Date moves it to 03:30. */
    const zoneHasGap = () => new Date(2027, 2, 14, 2, 30).getHours() === 3;

    it('rejects a local time skipped by the spring-forward change', (context) => {
      if (!zoneHasGap()) context.skip();
      expect(dt.parseDate('2027/03/14 02:30', 'yyyy/LL/dd HH:mm')).toBeNull();
      expect(dt.parseDate('2027/03/14 02:30:00', 'yyyy/LL/dd HH:mm:ss')).toBeNull();
      // The times around the gap, and the same time on other days, still parse.
      expect(dt.parseDate('2027/03/14 01:59', 'yyyy/LL/dd HH:mm')).toEqual(new Date(2027, 2, 14, 1, 59));
      expect(dt.parseDate('2027/03/14 03:30', 'yyyy/LL/dd HH:mm')).toEqual(new Date(2027, 2, 14, 3, 30));
      expect(dt.parseDate('2027/03/13 02:30', 'yyyy/LL/dd HH:mm')).toEqual(new Date(2027, 2, 13, 2, 30));
      // A time-only format takes the day from `now`.
      expect(dt.parseDate('02:30', 'HH:mm', 'en', new Date(2027, 2, 14, 12))).toBeNull();
      expect(dt.parseDate('2027/03/14', 'yyyy/LL/dd')).toEqual(new Date(2027, 2, 14));
      // The fall-back hour exists (twice), so it parses.
      expect(dt.parseDate('2027/11/07 01:30', 'yyyy/LL/dd HH:mm')?.getHours()).toBe(1);
    });

    it('marks such a time as invalid in the date and time field', async (context) => {
      if (!zoneHasGap()) context.skip();
      const user = userEvent.setup();
      render(<DatetimeInput label="Window start" locale="en" format="yyyy/LL/dd HH:mm" defaultValue="" />);
      const input = screen.getByRole('textbox', { name: 'Window start' });
      await user.type(input, '2027/03/14 02:30');
      expect(input).toHaveAttribute('aria-invalid', 'true');
      await user.clear(input);
      await user.type(input, '2027/03/14 03:30');
      expect(input).not.toHaveAttribute('aria-invalid');
    });
  });

  it('splits a date-time format into its date and time parts', () => {
    expect(dt.splitDateTimeFormat('yyyy/LL/dd HH:mm:ss')).toEqual({ dateFormat: 'yyyy/LL/dd', timeFormat: 'HH:mm:ss' });
    expect(dt.splitDateTimeFormat('dd.MM.yyyy, hh:mm a')).toEqual({ dateFormat: 'dd.MM.yyyy', timeFormat: 'hh:mm a' });
  });
});

describe('DatePicker', () => {
  it('shows the month with localized weekdays, today and week numbers', () => {
    render(<DatePicker locale="en" today={today} showWeekNumbers />);
    const grid = screen.getByRole('grid', { name: 'November 2026' });
    const headers = within(grid).getAllByRole('columnheader');
    expect(headers[1]).toHaveAccessibleName('Monday');
    expect(day('26 November 2026')).toHaveAttribute('aria-current', 'date');
    expect(within(grid).getAllByRole('rowheader').map((cell) => cell.textContent)).toEqual([
      '44',
      '45',
      '46',
      '47',
      '48',
      '49',
    ]);
  });

  it('starts the week on the given day and names days in the locale', () => {
    const { unmount } = render(<DatePicker locale="en" today={today} weekStartIndex={6} />);
    expect(screen.getAllByRole('columnheader')[0]).toHaveAccessibleName('Sunday');
    unmount();
    render(<DatePicker locale="de" defaultValue={{ from: '2026/03/10' }} singleSelection today={today} />);
    expect(screen.getAllByRole('columnheader')[0]).toHaveAccessibleName('Montag');
    expect(screen.getByRole('grid', { name: 'März 2026' })).toBeInTheDocument();
  });

  it('picks a single date in the given format', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onDateSelect = vi.fn();
    render(
      <DatePicker
        locale="en"
        today={today}
        singleSelection
        format="dd.MM.yyyy"
        defaultValue={{ from: '05.03.2026' }}
        onChange={onChange}
        onDateSelect={onDateSelect}
      />,
    );
    expect(day('5 March 2026')).toHaveAttribute('aria-selected', 'true');
    await user.click(day('6 March 2026'));
    expect(onChange).toHaveBeenLastCalledWith({ from: '06.03.2026', to: undefined, isoFrom: '2026-03-06', isoTo: undefined });
    expect(onDateSelect).toHaveBeenCalledTimes(1);
    expect(day('6 March 2026')).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('button', { name: 'Done' })).not.toBeInTheDocument();
  });

  it('picks a range in either order and applies it with Done', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onDateSelect = vi.fn();
    render(<DatePicker locale="en" today={today} onChange={onChange} onDateSelect={onDateSelect} />);
    await user.click(day('10 November 2026'));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ from: '2026/11/10', to: undefined }));
    expect(screen.getByRole('button', { name: 'Done' })).toBeDisabled();
    await user.click(day('5 November 2026'));
    expect(onChange).toHaveBeenLastCalledWith({
      from: '2026/11/05',
      to: '2026/11/10',
      isoFrom: '2026-11-05',
      isoTo: '2026-11-10',
    });
    expect(day('7 November 2026')).toHaveClass('range');
    expect(day('10 November 2026')).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(onDateSelect).toHaveBeenCalledWith(expect.objectContaining({ from: '2026/11/05', to: '2026/11/10' }));
  });

  it('disables days, months and years outside the min and max dates', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DatePicker
        locale="en"
        today={today}
        singleSelection
        minDate="2026/11/10"
        maxDate="2026/12/20"
        onChange={onChange}
      />,
    );
    expect(day('5 November 2026')).toHaveAttribute('aria-disabled', 'true');
    await user.click(day('5 November 2026'));
    expect(onChange).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: /Select month/ }));
    const months = screen.getByRole('listbox', { name: 'Select month' });
    expect(within(months).getByRole('option', { name: 'October' })).toHaveAttribute('aria-disabled', 'true');
    expect(within(months).getByRole('option', { name: 'November' })).toHaveAttribute('aria-selected', 'true');
  });

  it('disables single days with isDateDisabled', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const weekend = (date: Date) => date.getDay() === 0 || date.getDay() === 6;
    render(<DatePicker locale="en" today={today} singleSelection isDateDisabled={weekend} onChange={onChange} />);
    expect(day('28 November 2026')).toHaveAttribute('aria-disabled', 'true');
    expect(day('27 November 2026')).not.toHaveAttribute('aria-disabled');
    day('27 November 2026').focus();
    await user.keyboard('{ArrowRight}{Enter}');
    expect(day('28 November 2026')).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('changes the month with the arrows and the month and year lists', async () => {
    const user = userEvent.setup();
    render(<DatePicker locale="en" today={today} singleSelection />);
    await user.click(screen.getByRole('button', { name: 'Change calendar view to next month' }));
    expect(screen.getByRole('grid', { name: 'December 2026' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Select month/ }));
    await user.click(screen.getByRole('option', { name: 'March' }));
    expect(screen.getByRole('grid', { name: 'March 2026' })).toBeInTheDocument();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Select year/ }));
    const years = screen.getByRole('listbox', { name: 'Select year' });
    // The checked year has focus; arrows move, Enter picks.
    expect(within(years).getByRole('option', { name: '2026' })).toHaveFocus();
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(screen.getByRole('grid', { name: 'March 2028' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Select year/ })).toHaveFocus();
  });

  it('starts the year list on the nearest year that can be picked', async () => {
    const user = userEvent.setup();
    render(<DatePicker locale="en" today={today} singleSelection minDate="2027/03/01" maxDate="2029/12/31" />);
    await user.click(screen.getByRole('button', { name: /Select year/ }));
    const years = screen.getByRole('listbox', { name: 'Select year' });
    expect(within(years).getByRole('option', { name: '2026' })).toHaveAttribute('aria-disabled', 'true');
    expect(within(years).getByRole('option', { name: '2027' })).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(within(years).getByRole('option', { name: '2027' })).toHaveFocus();
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    expect(within(years).getByRole('option', { name: '2029' })).toHaveFocus();
  });

  it('closes the month list with Escape without closing anything else', async () => {
    const user = userEvent.setup();
    render(<DatePicker locale="en" today={today} singleSelection />);
    await user.click(screen.getByRole('button', { name: /Select month/ }));
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Select month/ })).toHaveFocus();
  });

  it('moves through the days with the keyboard', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DatePicker locale="en" today={today} singleSelection defaultValue={{ from: '2026/11/12' }} onChange={onChange} />,
    );
    // One tab stop in the grid: the selected day.
    expect(day('12 November 2026')).toHaveAttribute('tabindex', '0');
    expect(day('26 November 2026')).toHaveAttribute('tabindex', '-1');
    day('12 November 2026').focus();
    await user.keyboard('{ArrowRight}');
    expect(day('13 November 2026')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(day('20 November 2026')).toHaveFocus();
    await user.keyboard('{PageDown}');
    expect(screen.getByRole('grid', { name: 'December 2026' })).toBeInTheDocument();
    expect(day('20 December 2026')).toHaveFocus();
    await user.keyboard('{Home}');
    expect(day('14 December 2026')).toHaveFocus();
    await user.keyboard('{End}');
    expect(day('20 December 2026')).toHaveFocus();
    await user.keyboard('{Shift>}{PageUp}{/Shift}');
    expect(day('20 December 2025')).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ from: '2025/12/20' }));
  });

  it('crosses into the previous month from the first day', async () => {
    const user = userEvent.setup();
    render(<DatePicker locale="en" today={today} singleSelection defaultValue={{ from: '2026/11/01' }} />);
    day('1 November 2026').focus();
    await user.keyboard('{ArrowLeft}');
    expect(day('31 October 2026')).toHaveFocus();
  });

  it('waits for Confirm and restores the selection on Cancel', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onDateChange = vi.fn();
    const onDateCancel = vi.fn();
    render(
      <DatePicker
        locale="en"
        today={today}
        singleSelection
        requireConfirmation
        defaultValue={{ from: '2026/11/12' }}
        onChange={onChange}
        onDateChange={onDateChange}
        onDateCancel={onDateCancel}
      />,
    );
    const confirm = screen.getByRole('button', { name: 'Confirm' });
    expect(confirm).toBeDisabled();
    await user.click(day('15 November 2026'));
    expect(onDateChange).toHaveBeenLastCalledWith(expect.objectContaining({ from: '2026/11/15' }));
    expect(onChange).not.toHaveBeenCalled();
    await user.click(confirm);
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ from: '2026/11/15' }));
    await user.click(day('20 November 2026'));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onDateCancel).toHaveBeenCalled();
    expect(day('15 November 2026')).toHaveAttribute('aria-selected', 'true');
    expect(day('20 November 2026')).toHaveAttribute('aria-selected', 'false');
  });

  it('follows a controlled value and shows its month', () => {
    const { rerender } = render(<DatePicker locale="en" today={today} singleSelection value={{ from: '2026/11/12' }} />);
    expect(day('12 November 2026')).toHaveAttribute('aria-selected', 'true');
    rerender(<DatePicker locale="en" today={today} singleSelection value={{ from: '2027/02/03' }} />);
    expect(screen.getByRole('grid', { name: 'February 2027' })).toBeInTheDocument();
    expect(day('3 February 2027')).toHaveAttribute('aria-selected', 'true');
  });
});

describe('TimePicker', () => {
  it('shows a column per unit of the format and applies a pick on Confirm', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onTimeChange = vi.fn();
    render(<TimePicker locale="en" defaultValue="09:30:15" onChange={onChange} onTimeChange={onTimeChange} />);
    expect(screen.getAllByRole('listbox').map((list) => list.getAttribute('aria-label'))).toEqual(['hr', 'min', 'sec']);
    expect(screen.getByRole('option', { name: 'hr: 9' })).toHaveAttribute('aria-selected', 'true');
    const confirm = screen.getByRole('button', { name: 'Confirm' });
    expect(confirm).toBeDisabled();
    await user.click(screen.getByRole('option', { name: 'min: 45' }));
    expect(onTimeChange).toHaveBeenLastCalledWith('09:45:15');
    expect(onChange).not.toHaveBeenCalled();
    await user.click(confirm);
    expect(onChange).toHaveBeenCalledWith('09:45:15');
  });

  it('restores the applied time on Cancel', async () => {
    const user = userEvent.setup();
    const onTimeCancel = vi.fn();
    render(<TimePicker locale="en" format="HH:mm" defaultValue="06:00" onTimeCancel={onTimeCancel} />);
    await user.click(screen.getByRole('option', { name: 'hr: 7' }));
    expect(screen.getByRole('option', { name: 'hr: 7' })).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onTimeCancel).toHaveBeenCalled();
    expect(screen.getByRole('option', { name: 'hr: 6' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('listbox', { name: 'sec' })).not.toBeInTheDocument();
  });

  it('uses a 12-hour clock with AM and PM', async () => {
    const user = userEvent.setup();
    const onTimeChange = vi.fn();
    render(<TimePicker locale="en" format="hh:mm a" defaultValue="09:30 AM" onTimeChange={onTimeChange} />);
    const hours = screen.getByRole('listbox', { name: 'hr' });
    expect(within(hours).getAllByRole('option')).toHaveLength(12);
    expect(within(hours).getAllByRole('option')[0]).toHaveTextContent('01');
    await user.click(screen.getByRole('option', { name: 'PM' }));
    expect(onTimeChange).toHaveBeenLastCalledWith('09:30 PM');
  });

  it('moves to the nearest allowed time when AM or PM alone would be out of bounds', async () => {
    const user = userEvent.setup();
    const onTimeChange = vi.fn();
    render(
      <TimePicker
        locale="en"
        format="hh:mm a"
        defaultValue="11:30 AM"
        minTime="11:00 AM"
        maxTime="01:00 PM"
        onTimeChange={onTimeChange}
      />,
    );
    await user.click(screen.getByRole('option', { name: 'PM' }));
    expect(onTimeChange).toHaveBeenLastCalledWith('01:00 PM');
  });

  it('falls back to a step of 1 for steps that are not whole numbers', () => {
    render(<TimePicker locale="en" format="HH:mm" defaultValue="10:00" minuteInterval={0.5} />);
    expect(within(screen.getByRole('listbox', { name: 'min' })).getAllByRole('option')).toHaveLength(60);
  });

  it('steps by the intervals and disables times outside the limits', () => {
    render(
      <TimePicker
        locale="en"
        format="HH:mm"
        defaultValue="10:00"
        minuteInterval={15}
        minTime="08:00"
        maxTime="17:00"
      />,
    );
    const minutes = screen.getByRole('listbox', { name: 'min' });
    expect(within(minutes).getAllByRole('option').map((option) => option.textContent)).toEqual(['00', '15', '30', '45']);
    expect(screen.getByRole('option', { name: 'hr: 7' })).toBeDisabled();
    expect(screen.getByRole('option', { name: 'hr: 17' })).toBeEnabled();
    expect(screen.getByRole('option', { name: 'hr: 18' })).toBeDisabled();
  });

  it('ignores the seconds of the current time that the format does not show', async () => {
    // Only Date is faked, so user-event's timers still run.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 26, 14, 23, 45, 678));
    try {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<TimePicker locale="en" format="HH:mm" maxTime="22:00" onChange={onChange} />);
      await user.click(screen.getByRole('option', { name: 'hr: 22' }));
      await user.click(screen.getByRole('option', { name: 'min: 0' }));
      const confirm = screen.getByRole('button', { name: 'Confirm' });
      expect(confirm).toBeEnabled();
      await user.click(confirm);
      expect(onChange).toHaveBeenCalledWith('22:00');
    } finally {
      vi.useRealTimers();
    }
  });

  it('moves within a column with the arrow keys and picks with Enter', async () => {
    const user = userEvent.setup();
    const onTimeChange = vi.fn();
    render(<TimePicker locale="en" format="HH:mm" defaultValue="10:20" onTimeChange={onTimeChange} />);
    const ten = screen.getByRole('option', { name: 'hr: 10' });
    expect(ten).toHaveAttribute('tabindex', '0');
    ten.focus();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('option', { name: 'hr: 12' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onTimeChange).toHaveBeenLastCalledWith('12:20');
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('option', { name: 'hr: 11' })).toHaveFocus();
  });
});

describe('DatetimePicker', () => {
  it('applies a date and a time together with Done', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onDateChange = vi.fn();
    render(
      <DatetimePicker
        locale="en"
        today={today}
        singleSelection
        defaultValue={{ from: '2026/11/20', time: '08:00:00' }}
        onChange={onChange}
        onDateChange={onDateChange}
      />,
    );
    const done = screen.getByRole('button', { name: 'Done' });
    expect(done).toBeDisabled();
    await user.click(day('24 November 2026'));
    expect(onDateChange).toHaveBeenLastCalledWith(expect.objectContaining({ from: '2026/11/24' }));
    await user.click(screen.getByRole('option', { name: 'hr: 10' }));
    expect(onChange).not.toHaveBeenCalled();
    await user.click(done);
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ from: '2026/11/24', time: '10:00:00', isoFrom: '2026-11-24' }),
    );
  });

  it('keeps Done disabled for a date that does not exist', () => {
    render(<DatetimePicker locale="en" today={today} singleSelection defaultValue={{ from: '2026/02/30' }} />);
    expect(screen.getByRole('button', { name: 'Done' })).toBeDisabled();
  });

  it('discards the picks on Cancel with confirmation', async () => {
    const user = userEvent.setup();
    const onDateCancel = vi.fn();
    render(
      <DatetimePicker
        locale="en"
        today={today}
        singleSelection
        requireConfirmation
        defaultValue={{ from: '2026/11/20', time: '08:00:00' }}
        onDateCancel={onDateCancel}
      />,
    );
    await user.click(day('24 November 2026'));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onDateCancel).toHaveBeenCalled();
    expect(day('20 November 2026')).toHaveAttribute('aria-selected', 'true');
  });
});

describe('DateInput', () => {
  function DateHarness(props: Partial<Parameters<typeof DateInput>[0]>) {
    const [value, setValue] = useState(props.defaultValue ?? '');
    return <DateInput label="Inspection date" locale="en" today={today} value={value} onChange={setValue} {...props} />;
  }

  it('validates typed text against the format and the limits', async () => {
    const user = userEvent.setup();
    const onValidityChange = vi.fn();
    render(<DateHarness minDate="2026/11/10" onValidityChange={onValidityChange} />);
    const input = screen.getByRole('textbox', { name: 'Inspection date' });
    await user.type(input, '2026/13/01');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Date is not valid');
    expect(onValidityChange).toHaveBeenLastCalledWith({ valid: false, valueMissing: false });
    await user.clear(input);
    await user.type(input, '2026/11/05');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    await user.clear(input);
    await user.type(input, '2026/11/12');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(onValidityChange).toHaveBeenLastCalledWith({ valid: true, valueMissing: false });
  });

  it('treats a disabled day as invalid', async () => {
    const user = userEvent.setup();
    render(<DateHarness isDateDisabled={(date) => date.getDay() === 0 || date.getDay() === 6} />);
    const input = screen.getByRole('textbox', { name: 'Inspection date' });
    await user.type(input, '2026/11/28');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    await user.clear(input);
    await user.type(input, '2026/11/27');
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  it('fails native form validation while the text is invalid', async () => {
    const user = userEvent.setup();
    render(
      <form>
        <DateHarness name="inspection" />
      </form>,
    );
    const input = screen.getByRole('textbox', { name: 'Inspection date' }) as HTMLInputElement;
    await user.type(input, '2026/02/30');
    expect(input.checkValidity()).toBe(false);
    expect(input.validationMessage).toBe('Date is not valid');
    await user.clear(input);
    await user.type(input, '2026/02/27');
    expect(input.checkValidity()).toBe(true);
  });

  it('closes when focus moves on to another control', async () => {
    const user = userEvent.setup();
    render(
      <>
        <DateHarness />
        <button type="button">Save</button>
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Open calendar' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('prefers its own invalid text', async () => {
    const user = userEvent.setup();
    render(<DateHarness invalidText="Use the format yyyy/mm/dd." />);
    const input = screen.getByRole('textbox', { name: 'Inspection date' });
    await user.type(input, 'tomorrow');
    expect(input).toHaveAccessibleDescription('Use the format yyyy/mm/dd.');
  });

  it('opens the calendar from the button and writes the picked date', async () => {
    const user = userEvent.setup();
    render(<DateHarness />);
    const input = screen.getByRole('textbox', { name: 'Inspection date' });
    const button = screen.getByRole('button', { name: 'Open calendar' });
    expect(button).toHaveAttribute('tabindex', '-1');
    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    const dialog = screen.getByRole('dialog', { name: 'Inspection date' });
    expect(input).toHaveFocus();
    await user.click(within(dialog).getByRole('gridcell', { name: '18 November 2026' }));
    expect(input).toHaveValue('2026/11/18');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(input).toHaveFocus();
  });

  it('opens with Arrow Down, picks with the keyboard and closes with Escape', async () => {
    const user = userEvent.setup();
    render(<DateHarness defaultValue="2026/11/12" />);
    const input = screen.getByRole('textbox', { name: 'Inspection date' });
    await user.click(input);
    await user.keyboard('{ArrowDown}');
    expect(day('12 November 2026')).toHaveFocus();
    await user.keyboard('{ArrowRight}{Enter}');
    expect(input).toHaveValue('2026/11/13');
    expect(input).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(input).toHaveFocus();
  });

  it('closes when a press lands outside', async () => {
    const user = userEvent.setup();
    render(
      <>
        <DateHarness />
        <button type="button">Elsewhere</button>
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Open calendar' }));
    // The month list opens in its own layer; using it keeps the calendar open.
    await user.click(screen.getByRole('button', { name: /Select month/ }));
    await user.click(screen.getByRole('option', { name: 'May' }));
    expect(screen.getByRole('grid', { name: 'May 2026' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('hides the calendar button when read-only', () => {
    render(<DateHarness readOnly defaultValue="2026/11/12" />);
    expect(screen.queryByRole('button', { name: 'Open calendar' })).not.toBeInTheDocument();
  });
});

describe('TimeInput', () => {
  it('validates the text and applies a time confirmed in the picker', async () => {
    const user = userEvent.setup();
    function Harness() {
      const [value, setValue] = useState('06:00');
      return (
        <TimeInput label="Shift start" format="HH:mm" locale="en" minTime="05:00" value={value} onChange={setValue} />
      );
    }
    render(<Harness />);
    const input = screen.getByRole('textbox', { name: 'Shift start' });
    await user.click(screen.getByRole('button', { name: 'Toggle time picker' }));
    const dialog = screen.getByRole('dialog', { name: 'Shift start' });
    await user.click(within(dialog).getByRole('option', { name: 'hr: 7' }));
    expect(input).toHaveValue('06:00');
    await user.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    expect(input).toHaveValue('07:00');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.clear(input);
    await user.type(input, '04:30');
    expect(input).toHaveAccessibleDescription('Time is not valid');
  });
});

describe('TimeInput focus', () => {
  it('tabs from the AM/PM column to the footer, also after arrowing to the other half', async () => {
    const user = userEvent.setup();
    render(<TimeInput label="Pump start" format="hh:mm a" locale="en" defaultValue="07:45 AM" />);
    await user.click(screen.getByRole('textbox', { name: 'Pump start' }));
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('option', { name: 'hr: 7' })).toHaveFocus();
    screen.getByRole('option', { name: 'AM' }).focus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('option', { name: 'PM' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });
});

describe('DatetimeInput', () => {
  it('writes each pick into the field and closes with Done', async () => {
    const user = userEvent.setup();
    function Harness() {
      const [value, setValue] = useState('2026/11/20 08:00:00');
      return <DatetimeInput label="Window start" locale="en" today={today} value={value} onChange={setValue} />;
    }
    render(<Harness />);
    const input = screen.getByRole('textbox', { name: 'Window start' });
    await user.click(screen.getByRole('button', { name: 'Toggle calendar' }));
    await user.click(day('24 November 2026'));
    expect(input).toHaveValue('2026/11/24 08:00:00');
    await user.click(screen.getByRole('option', { name: 'hr: 10' }));
    expect(input).toHaveValue('2026/11/24 10:00:00');
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.clear(input);
    await user.type(input, '2026/11/24 25:00:00');
    expect(input).toHaveAccessibleDescription('Date time is not valid');
  });
});

describe('DateDropdown', () => {
  const options: DateRangeOption[] = [
    { id: 'last-7', label: 'Last 7 days', from: '2026/11/19', to: '2026/11/26' },
    { id: 'last-30', label: 'Last 30 days', from: '2026/10/27', to: '2026/11/26' },
  ];

  it('applies a preset range and shows it on the button', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<DateDropdown locale="en" today={today} dateRangeOptions={options} onChange={onChange} />);
    const trigger = screen.getByRole('button', { name: 'No range set' });
    await user.click(trigger);
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /Last 7 days/ }));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'last-7', label: 'Last 7 days', from: '2026/11/19', to: '2026/11/26' }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveTextContent('2026/11/19 - 2026/11/26');
    expect(trigger).toHaveFocus();
    await user.click(trigger);
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: /Last 7 days/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('picks a custom range in the calendar', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onDateRangeChange = vi.fn();
    render(
      <DateDropdown
        locale="en"
        today={today}
        dateRangeOptions={options}
        onChange={onChange}
        onDateRangeChange={onDateRangeChange}
      />,
    );
    const trigger = screen.getByRole('button', { name: 'No range set' });
    await user.click(trigger);
    await user.click(day('3 November 2026'));
    expect(onDateRangeChange).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'custom', from: '2026/11/03' }));
    expect(trigger).toHaveTextContent('2026/11/03 -');
    expect(onChange).not.toHaveBeenCalled();
    await user.click(day('9 November 2026'));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ id: 'custom', from: '2026/11/03', to: '2026/11/09' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('waits for Confirm and discards on Escape', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onDateRangeChange = vi.fn();
    render(
      <DateDropdown
        locale="en"
        today={today}
        dateRangeOptions={options}
        requireConfirmation
        i18nConfirm="Apply"
        defaultValue={{ id: 'last-30' }}
        onChange={onChange}
        onDateRangeChange={onDateRangeChange}
      />,
    );
    const trigger = screen.getByRole('button', { name: '2026/10/27 - 2026/11/26' });
    await user.click(trigger);
    await user.click(screen.getByRole('button', { name: /Last 7 days/ }));
    expect(onChange).not.toHaveBeenCalled();
    expect(trigger).toHaveTextContent('2026/10/27 - 2026/11/26');
    await user.click(screen.getByRole('button', { name: 'Apply' }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ id: 'last-7' }));
    expect(trigger).toHaveTextContent('2026/11/19 - 2026/11/26');
    await user.click(trigger);
    await user.click(day('4 November 2026'));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onDateRangeChange).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'last-7' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(trigger).toHaveFocus();
  });

  it('keeps Confirm disabled for a pending range the new limits no longer allow', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const props = { locale: 'en', today, requireConfirmation: true, onChange };
    const { rerender } = render(<DateDropdown {...props} />);
    await user.click(screen.getByRole('button', { name: 'No range set' }));
    await user.click(day('3 November 2026'));
    await user.click(day('9 November 2026'));
    const confirm = () => screen.getByRole('button', { name: 'Confirm' });
    expect(confirm()).toBeEnabled();
    rerender(<DateDropdown {...props} minDate="2026/11/20" />);
    expect(confirm()).toBeDisabled();
    await user.click(confirm());
    expect(onChange).not.toHaveBeenCalled();
    // A disabled day at one end counts too.
    rerender(<DateDropdown {...props} isDateDisabled={(date) => date.getDate() === 9} />);
    expect(confirm()).toBeDisabled();
    rerender(<DateDropdown {...props} minDate="2026/11/01" />);
    expect(confirm()).toBeEnabled();
    await user.click(confirm());
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ id: 'custom', from: '2026/11/03', to: '2026/11/09' }));
  });

  it('discards a pending pick when it is disabled', async () => {
    const user = userEvent.setup();
    const onDateRangeChange = vi.fn();
    const { rerender } = render(
      <DateDropdown locale="en" today={today} defaultValue={{ id: 'last-7' }} dateRangeOptions={options} onDateRangeChange={onDateRangeChange} />,
    );
    await user.click(screen.getByRole('button', { name: '2026/11/19 - 2026/11/26' }));
    await user.click(day('4 November 2026'));
    rerender(
      <DateDropdown
        locale="en"
        today={today}
        defaultValue={{ id: 'last-7' }}
        dateRangeOptions={options}
        onDateRangeChange={onDateRangeChange}
        disabled
      />,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onDateRangeChange).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'last-7' }));
    expect(screen.getByRole('button', { name: '2026/11/19 - 2026/11/26' })).toBeDisabled();
  });
});
