import { useState } from 'react';
import {
  DateDropdown,
  DateInput,
  DatePicker,
  DatetimeInput,
  DatetimePicker,
  Grid,
  GridItem,
  Section,
  Stack,
  TimeInput,
  TimePicker,
} from '@ixa/ui';
import type { DateDropdownValue, DateRange, DateRangeOption, DatetimeValue } from '@ixa/ui';
import { Demo, DemoRow } from '../Demo';
import styles from '../UiKitPage.module.css';

/** A date as yyyy/LL/dd, the default format of the date components. */
function ymd(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())}`;
}

function daysFromToday(days: number): Date {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}

const todayText = ymd(new Date());
const firstOfMonth = (() => {
  const date = new Date();
  date.setDate(1);
  return ymd(date);
})();

const reportRanges: DateRangeOption[] = [
  { id: 'today', label: 'Today', from: todayText, to: todayText },
  { id: 'last-7', label: 'Last 7 days', from: ymd(daysFromToday(-6)), to: todayText },
  { id: 'last-30', label: 'Last 30 days', from: ymd(daysFromToday(-29)), to: todayText },
  { id: 'this-month', label: 'This month', from: firstOfMonth, to: todayText },
];

/** Inspections run on weekdays only. */
const isWeekend = (date: Date) => date.getDay() === 0 || date.getDay() === 6;

const describeRange = (range: DateRange) =>
  range.from ? (range.to && range.to !== range.from ? `${range.from} to ${range.to}` : range.from) : 'No date picked';

export function DateTimeSection() {
  const [inspection, setInspection] = useState<DateRange>(() => {
    // The next weekday at least three days out.
    let offset = 3;
    while (isWeekend(daysFromToday(offset))) offset += 1;
    return { from: ymd(daysFromToday(offset)) };
  });
  const [outage, setOutage] = useState<DateRange>({ from: ymd(daysFromToday(7)), to: ymd(daysFromToday(9)) });
  const [handover, setHandover] = useState('14:00');
  const [restart, setRestart] = useState<DatetimeValue>({ from: ymd(daysFromToday(1)), time: '06:30:00' });
  const [calibration, setCalibration] = useState(ymd(daysFromToday(14)));
  const [audit, setAudit] = useState('2026/02/30');
  const [shiftStart, setShiftStart] = useState('06:00');
  const [lateShift, setLateShift] = useState('23:30');
  const [batchStart, setBatchStart] = useState(`${ymd(daysFromToday(2))} 08:15`);
  const [report, setReport] = useState<DateDropdownValue>({ id: 'last-7' });
  const [trend, setTrend] = useState<DateDropdownValue>({ id: 'last-30' });

  return (
    <Section
      title="Date and time"
      description="Pickers for a day, a range, a time or both, and fields that check typed dates against the format and limits."
    >
      <Grid columns={{ base: 1, lg: 2 }} gap={60}>
        <Demo
          title="Date picker"
          description="Pick one day or a range. Arrow keys move between days; Page Up and Page Down change the month."
        >
          <Stack direction="row" gap={60} wrap align="flex-start">
            <Stack gap={40}>
              <DatePicker
                singleSelection
                value={inspection}
                onChange={setInspection}
                minDate={todayText}
                isDateDisabled={isWeekend}
              />
              <p className={styles.note}>Inspection (weekdays only): {describeRange(inspection)}</p>
            </Stack>
            <Stack gap={40}>
              <DatePicker value={outage} onChange={setOutage} showWeekNumbers />
              <p className={styles.note}>Planned outage: {describeRange(outage)}</p>
            </Stack>
          </Stack>
        </Demo>

        <Demo title="Time picker" description="One column per unit of the format. Picks wait for Confirm.">
          <Stack direction="row" gap={60} wrap align="flex-start">
            <Stack gap={40}>
              <TimePicker format="HH:mm" minuteInterval={15} value={handover} onChange={setHandover} />
              <p className={styles.note}>Shift handover at {handover} (15 min steps)</p>
            </Stack>
            <TimePicker format="hh:mm:ss a" defaultValue="07:45:00 AM" i18nHeader="Pump start" />
          </Stack>
        </Demo>

        {/* The date and time picker is wider than half a row: it gets the whole row. */}
        <GridItem span={{ base: 1, lg: 2 }}>
          <Demo
            title="Date and time picker"
            description="A day and a time in one card, applied with Done. Restarts can't be planned in the past."
          >
            <Stack gap={40}>
              <DatetimePicker
                singleSelection
                value={restart}
                onChange={setRestart}
                minDate={todayText}
                timeFormat="HH:mm:ss"
              />
              <p className={styles.note}>
                Line 3 restart: {restart.from ?? 'No date picked'} at {restart.time ?? 'no time picked'}
              </p>
            </Stack>
          </Demo>
        </GridItem>

        <Demo
          title="Date dropdown"
          description="A button that shows the range, with preset ranges and a calendar for a custom one."
        >
          <DemoRow label="Applied at once">
            <DateDropdown dateRangeOptions={reportRanges} value={report} onChange={setReport} aria-label="Report period" />
          </DemoRow>
          <DemoRow label="With Apply and Cancel">
            <DateDropdown
              variant="secondary"
              dateRangeOptions={reportRanges}
              value={trend}
              onChange={setTrend}
              requireConfirmation
              i18nConfirm="Apply"
              aria-label="Trend period"
            />
          </DemoRow>
        </Demo>

        <Demo
          title="Date, time and date-time input"
          description="Type in the field or open the picker with the button or Arrow Down. Invalid text says how to fix it."
        >
          <Grid columns={{ base: 1, md: 2 }} gap={60}>
            <DateInput
              label="Next calibration"
              value={calibration}
              onChange={setCalibration}
              minDate={todayText}
              helperText="Due every 30 days."
              placeholder="yyyy/mm/dd"
            />
            <DateInput
              label="Audit date"
              value={audit}
              onChange={setAudit}
              i18nErrorDateUnparsable="Enter a real date as yyyy/mm/dd."
            />
            <TimeInput
              label="Shift start"
              format="HH:mm"
              minuteInterval={15}
              minTime="05:00"
              maxTime="22:00"
              value={shiftStart}
              onChange={setShiftStart}
              helperText="Between 05:00 and 22:00."
            />
            <TimeInput
              label="Late shift start"
              format="HH:mm"
              minTime="05:00"
              maxTime="22:00"
              value={lateShift}
              onChange={setLateShift}
              i18nErrorTimeUnparsable="Shifts start between 05:00 and 22:00."
            />
            <DatetimeInput
              label="Batch start"
              format="yyyy/LL/dd HH:mm"
              value={batchStart}
              onChange={setBatchStart}
              minDate={todayText}
              infoText="The oven needs 45 min to heat up."
            />
            <DateInput label="Commissioned" value="2019/04/08" readOnly validText="Matches the asset register." />
          </Grid>
        </Demo>
      </Grid>
    </Section>
  );
}
