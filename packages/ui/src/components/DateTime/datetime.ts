/*
 * Date and time helpers for the date and time pickers (iX utils/datetime, without Luxon).
 *
 * Formats use the Luxon tokens iX documents, the subset that date and time fields need:
 *   year     y (2026), yy (26; parsing also takes 2026), yyyy (2026)
 *   month    L or M (7), LL or MM (07), LLL or MMM (Jul), LLLL or MMMM (July); M names are the
 *            form used inside a date (Russian "5 июля"), L names the standalone form ("июль")
 *   day      d (5), dd (05)
 *   weekday  E or c (1 to 7, Monday = 1), EEE or ccc (Mon), EEEE or cccc (Monday)
 *   week     W (ISO week number), WW (padded); checked when parsing (1 to 53) but not used
 *   time     H HH (0 to 23), h hh (1 to 12), m mm, s ss, S (millisecond), SSS (padded), a (AM/PM)
 *   macros   T (HH:mm), TT (HH:mm:ss), t (h:mm a), tt (h:mm:ss a),
 *            D (L/d/yyyy), DD (LLL d, yyyy), DDD (LLLL d, yyyy)
 * Text in single quotes is literal ('T'); '' is a quote. Names come from Intl for the locale.
 * Macros expand to their English pattern; Luxon would localize them.
 */

/** A time of day. */
export interface TimeOfDay {
  hour: number;
  minute: number;
  second: number;
  millisecond: number;
}

interface FormatToken {
  literal: boolean;
  value: string;
}

const MACROS: Record<string, string> = {
  D: 'L/d/yyyy',
  DD: 'LLL d, yyyy',
  DDD: 'LLLL d, yyyy',
  t: 'h:mm a',
  tt: 'h:mm:ss a',
  T: 'HH:mm',
  TT: 'HH:mm:ss',
};

const tokenCache = new Map<string, readonly FormatToken[]>();

/** Splits a format into tokens and literal text, with macros expanded. */
export function tokenize(format: string): readonly FormatToken[] {
  const cached = tokenCache.get(format);
  if (cached) return cached;
  const tokens: FormatToken[] = [];
  const pushLiteral = (text: string) => {
    if (!text) return;
    const last = tokens[tokens.length - 1];
    if (last?.literal) last.value += text;
    else tokens.push({ literal: true, value: text });
  };
  let i = 0;
  while (i < format.length) {
    const c = format[i]!;
    if (c === "'") {
      if (format[i + 1] === "'") {
        pushLiteral("'");
        i += 2;
        continue;
      }
      const end = format.indexOf("'", i + 1);
      pushLiteral(end === -1 ? format.slice(i + 1) : format.slice(i + 1, end));
      i = end === -1 ? format.length : end + 1;
      continue;
    }
    if (/[A-Za-z]/.test(c)) {
      let j = i;
      while (j < format.length && format[j] === c) j++;
      const run = format.slice(i, j);
      const macro = MACROS[run];
      if (macro) {
        for (const token of tokenize(macro)) {
          if (token.literal) pushLiteral(token.value);
          else tokens.push({ ...token });
        }
      } else {
        tokens.push({ literal: false, value: run });
      }
      i = j;
      continue;
    }
    pushLiteral(c);
    i++;
  }
  tokenCache.set(format, tokens);
  return tokens;
}

/* ------------------------------------------------------------------------------------------ */
/* Locale names                                                                                */
/* ------------------------------------------------------------------------------------------ */

type NameStyle = 'long' | 'short' | 'narrow';

const nameCache = new Map<string, string[]>();

function dateTimeFormat(locale: string | undefined, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  try {
    return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
  } catch {
    // An unknown locale tag: fall back to English rather than breaking the picker.
    return new Intl.DateTimeFormat('en', { ...options, timeZone: 'UTC' });
  }
}

/**
 * The twelve month names, January first, e.g. `July` (long) or `Jul` (short). `standalone` is
 * the form on its own (a calendar header); `format` the form inside a date, which differs in
 * some languages (Russian "июль" and "5 июля").
 */
export function monthNames(
  locale?: string,
  style: NameStyle = 'long',
  context: 'standalone' | 'format' = 'standalone',
): string[] {
  const key = `month|${locale ?? ''}|${style}|${context}`;
  let names = nameCache.get(key);
  if (!names) {
    if (context === 'format') {
      const format = dateTimeFormat(locale, { day: 'numeric', month: style });
      const standalone = monthNames(locale, style);
      names = standalone.map(
        (fallback, month) =>
          format.formatToParts(Date.UTC(2021, month, 15)).find((part) => part.type === 'month')?.value ?? fallback,
      );
    } else {
      const format = dateTimeFormat(locale, { month: style });
      names = Array.from({ length: 12 }, (_, month) => format.format(Date.UTC(2021, month, 15)));
    }
    nameCache.set(key, names);
  }
  return names;
}

/** The seven weekday names, Monday first (like Luxon's `Info.weekdays()`). */
export function weekdayNames(locale?: string, style: NameStyle = 'long'): string[] {
  const key = `weekday|${locale ?? ''}|${style}`;
  let names = nameCache.get(key);
  if (!names) {
    const format = dateTimeFormat(locale, { weekday: style });
    // 2024-01-01 was a Monday.
    names = Array.from({ length: 7 }, (_, day) => format.format(Date.UTC(2024, 0, 1 + day)));
    nameCache.set(key, names);
  }
  return names;
}

/** The AM and PM labels of the locale. */
export function meridiems(locale?: string): [string, string] {
  const key = `meridiem|${locale ?? ''}`;
  let names = nameCache.get(key);
  if (!names) {
    const format = dateTimeFormat(locale, { hour: 'numeric', hour12: true });
    const label = (hour: number, fallback: string) =>
      format.formatToParts(Date.UTC(2021, 0, 1, hour)).find((part) => part.type === 'dayPeriod')?.value ?? fallback;
    names = [label(9, 'AM'), label(21, 'PM')];
    nameCache.set(key, names);
  }
  return [names[0]!, names[1]!];
}

let graphemeSegmenter: Intl.Segmenter | undefined;

/** Number of user-perceived characters in `value`. */
function graphemeLength(value: string): number {
  if (typeof Intl.Segmenter !== 'function') return [...value].length;
  graphemeSegmenter ??= new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  return [...graphemeSegmenter.segment(value)].length;
}

/** Days of the week, wrapped into 0 to 6 (also for negatives). */
function normaliseColumn(value: number): number {
  return ((value % 7) + 7) % 7;
}

/**
 * The public `weekStartIndex` narrowed to 0 to 6: 0 is Monday, 6 is Sunday. Floored and wrapped;
 * anything that is not a finite number is Monday.
 */
export function weekStartFrom(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return 0;
  return normaliseColumn(Math.floor(value));
}

/** The weekday names for a grid whose first column is `weekStart`. */
export function weekdayNamesFrom(weekStart: number, locale?: string, style: NameStyle = 'long'): string[] {
  const names = weekdayNames(locale, style);
  return Array.from({ length: 7 }, (_, column) => names[(column + weekStart) % 7]!);
}

/**
 * The column header labels: the short names, or all narrow names when any short name is longer
 * than six characters (as iX does, e.g. for Arabic).
 */
export function weekdayLabelsFrom(weekStart: number, locale?: string): string[] {
  const short = weekdayNamesFrom(weekStart, locale, 'short');
  return short.every((name) => graphemeLength(name) <= 6) ? short : weekdayNamesFrom(weekStart, locale, 'narrow');
}

/* ------------------------------------------------------------------------------------------ */
/* Calendar math (local dates)                                                                 */
/* ------------------------------------------------------------------------------------------ */

/** A local date at midnight. Years below 100 are taken literally. */
export function makeDate(year: number, month: number, day: number, time?: Partial<TimeOfDay>): Date {
  const date = new Date(2000, 0, 1, time?.hour ?? 0, time?.minute ?? 0, time?.second ?? 0, time?.millisecond ?? 0);
  date.setFullYear(year, month - 1, day);
  return date;
}

/** Milliseconds of a UTC date. Unlike Date.UTC, years below 100 are taken literally. */
function utcTime(year: number, monthIndex: number, day: number): number {
  const date = new Date(0);
  date.setUTCFullYear(year, monthIndex, day);
  return date.getTime();
}

export function daysInMonth(year: number, month: number): number {
  // Day 0 of the next month is the last day of this one.
  return new Date(utcTime(year, month, 0)).getUTCDate();
}

export function startOfDay(date: Date): Date {
  return makeDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

export function startOfMonth(date: Date): Date {
  return makeDate(date.getFullYear(), date.getMonth() + 1, 1);
}

/** The first of the month `months` away from `date`'s month. */
export function addMonths(date: Date, months: number): Date {
  return makeDate(date.getFullYear(), date.getMonth() + 1 + months, 1);
}

export function addDays(date: Date, days: number): Date {
  return makeDate(date.getFullYear(), date.getMonth() + 1, date.getDate() + days, timeOf(date));
}

/** Day number in `month` (any date in it), clamped to the month's length. */
export function dayOfMonth(month: Date, day: number): Date {
  const length = daysInMonth(month.getFullYear(), month.getMonth() + 1);
  return makeDate(month.getFullYear(), month.getMonth() + 1, Math.min(Math.max(day, 1), length));
}

/** Negative when `a` is a day before `b`, 0 on the same day. */
export function compareDays(a: Date, b: Date): number {
  return (
    a.getFullYear() - b.getFullYear() || a.getMonth() - b.getMonth() || a.getDate() - b.getDate()
  );
}

export function isSameDay(a: Date | undefined, b: Date | undefined): boolean {
  if (!a || !b) return !a && !b;
  return compareDays(a, b) === 0;
}

export function isSameMonth(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

/** ISO weekday: Monday 1 to Sunday 7. */
export function isoWeekday(date: Date): number {
  return date.getDay() === 0 ? 7 : date.getDay();
}

/** ISO 8601 week number. */
export function isoWeekNumber(date: Date): number {
  const utc = utcTime(date.getFullYear(), date.getMonth(), date.getDate());
  const thursday = new Date(utc + (4 - isoWeekday(date)) * 86_400_000);
  const yearStart = utcTime(thursday.getUTCFullYear(), 0, 1);
  return Math.ceil(((thursday.getTime() - yearStart) / 86_400_000 + 1) / 7);
}

/** Whether `date`'s day falls within `[min, max]` (each bound optional, inclusive). */
export function isDayWithinRange(date: Date, min?: Date | null, max?: Date | null): boolean {
  if (min && compareDays(date, min) < 0) return false;
  if (max && compareDays(date, max) > 0) return false;
  return true;
}

/** Whether `month` (any date in it) has a day within `[min, max]`. */
export function isMonthWithinRange(month: Date, min?: Date | null, max?: Date | null): boolean {
  const key = month.getFullYear() * 12 + month.getMonth();
  if (min && key < min.getFullYear() * 12 + min.getMonth()) return false;
  if (max && key > max.getFullYear() * 12 + max.getMonth()) return false;
  return true;
}

export function isYearWithinRange(year: number, min?: Date | null, max?: Date | null): boolean {
  if (min && year < min.getFullYear()) return false;
  if (max && year > max.getFullYear()) return false;
  return true;
}

export interface CalendarRow {
  /** ISO week number of the row (the week its Thursday falls in). */
  weekNumber: number;
  /** Seven day numbers; undefined for the cells before the 1st and after the last day. */
  days: Array<number | undefined>;
}

/** The calendar grid of `month` (any date in it) as rows of seven, first column `weekStart`. */
export function calendarRows(month: Date, weekStart = 0): CalendarRow[] {
  const year = month.getFullYear();
  const monthNumber = month.getMonth() + 1;
  const length = daysInMonth(year, monthNumber);
  const first = makeDate(year, monthNumber, 1);
  const leadingBlanks = normaliseColumn(isoWeekday(first) - 1 - weekStart);
  const rows: CalendarRow[] = [];
  for (let offset = -leadingBlanks; offset < length; offset += 7) {
    const rowStart = makeDate(year, monthNumber, 1 + offset);
    // A row is seven days, so it holds one Thursday: ISO numbers a week by its Thursday.
    const thursday = addDays(rowStart, normaliseColumn(4 - isoWeekday(rowStart)));
    rows.push({
      weekNumber: isoWeekNumber(thursday),
      days: Array.from({ length: 7 }, (_, column) => {
        const day = offset + column + 1;
        return day >= 1 && day <= length ? day : undefined;
      }),
    });
  }
  return rows;
}

/* ------------------------------------------------------------------------------------------ */
/* Time of day                                                                                  */
/* ------------------------------------------------------------------------------------------ */

export function timeOf(date: Date): TimeOfDay {
  return {
    hour: date.getHours(),
    minute: date.getMinutes(),
    second: date.getSeconds(),
    millisecond: date.getMilliseconds(),
  };
}

/** Milliseconds since midnight. */
export function msOfDay(time: TimeOfDay): number {
  return ((time.hour * 60 + time.minute) * 60 + time.second) * 1000 + time.millisecond;
}

/** The time of day `ms` milliseconds after midnight. */
export function timeFromMs(ms: number): TimeOfDay {
  return {
    hour: Math.floor(ms / 3_600_000),
    minute: Math.floor(ms / 60_000) % 60,
    second: Math.floor(ms / 1000) % 60,
    millisecond: ms % 1000,
  };
}

/** `date`'s day with the time of day `time`. */
export function withTime(date: Date, time: TimeOfDay): Date {
  return makeDate(date.getFullYear(), date.getMonth() + 1, date.getDate(), time);
}

export interface TimeUnits {
  hour: boolean;
  minute: boolean;
  second: boolean;
  millisecond: boolean;
  /** The format uses a 12-hour clock (h, hh or a). */
  twelveHour: boolean;
}

/** Which time columns a format shows. */
export function timeUnitsOf(format: string): TimeUnits {
  const units: TimeUnits = { hour: false, minute: false, second: false, millisecond: false, twelveHour: false };
  for (const token of tokenize(format)) {
    if (token.literal) continue;
    const c = token.value[0];
    if (c === 'H' || c === 'h') units.hour = true;
    if (c === 'h' || c === 'a') units.twelveHour = true;
    if (c === 'm') units.minute = true;
    if (c === 's') units.second = true;
    if (c === 'S') units.millisecond = true;
  }
  return units;
}

/** Whether the format has date tokens (year, month, day, weekday or week). */
export function hasDateTokens(format: string): boolean {
  return tokenize(format).some((token) => !token.literal && /^[yMLdEcW]/.test(token.value));
}

const TIME_TOKEN = /^[HhmsSa]/;

/**
 * Splits a date-time format into its date part and its time part, e.g.
 * `yyyy/LL/dd HH:mm:ss` into `yyyy/LL/dd` and `HH:mm:ss` (iX luxon-datetime-format-masks).
 */
export function splitDateTimeFormat(format: string): { dateFormat: string; timeFormat: string } {
  const tokens = tokenize(format);
  const first = tokens.findIndex((token) => !token.literal && TIME_TOKEN.test(token.value));
  if (first === -1) return { dateFormat: format, timeFormat: 'HH:mm:ss' };
  const serialize = (part: readonly FormatToken[]) =>
    part
      .map((token) => (token.literal ? (/[A-Za-z']/.test(token.value) ? `'${token.value.replace(/'/g, "''")}'` : token.value) : token.value))
      .join('');
  const datePart = [...tokens.slice(0, first)];
  // Drop the separator between the date and the time (spaces, a T or a comma).
  const last = datePart[datePart.length - 1];
  if (last?.literal) {
    const trimmed = last.value.replace(/[\s,T]+$/, '');
    if (trimmed) datePart[datePart.length - 1] = { literal: true, value: trimmed };
    else datePart.pop();
  }
  return {
    dateFormat: datePart.length ? serialize(datePart) : 'yyyy/LL/dd',
    timeFormat: serialize(tokens.slice(first)),
  };
}

/* ------------------------------------------------------------------------------------------ */
/* Format                                                                                       */
/* ------------------------------------------------------------------------------------------ */

function pad(value: number, length: number): string {
  const text = String(Math.abs(value)).padStart(length, '0');
  return value < 0 ? `-${text}` : text;
}

function nameStyle(length: number): NameStyle {
  return length === 3 ? 'short' : length === 4 ? 'long' : 'narrow';
}

function formatToken(date: Date, token: string, locale?: string): string {
  const n = token.length;
  switch (token[0]) {
    case 'y': {
      const year = date.getFullYear();
      if (n === 2) return pad(year % 100, 2);
      return pad(year, n === 1 ? 1 : n);
    }
    case 'M':
    case 'L':
      return n <= 2
        ? pad(date.getMonth() + 1, n)
        : monthNames(locale, nameStyle(n), token[0] === 'M' ? 'format' : 'standalone')[date.getMonth()]!;
    case 'd':
      return pad(date.getDate(), n);
    case 'E':
    case 'c':
      return n <= 2 ? String(isoWeekday(date)) : weekdayNames(locale, nameStyle(n))[isoWeekday(date) - 1]!;
    case 'W':
      return pad(isoWeekNumber(date), n);
    case 'H':
      return pad(date.getHours(), n);
    case 'h':
      return pad(date.getHours() % 12 || 12, n);
    case 'm':
      return pad(date.getMinutes(), n);
    case 's':
      return pad(date.getSeconds(), n);
    case 'S':
      return n >= 3 ? pad(date.getMilliseconds(), 3) : String(date.getMilliseconds());
    case 'a':
      return meridiems(locale)[date.getHours() < 12 ? 0 : 1];
    default:
      return token;
  }
}

/** Formats `date` with a Luxon-style format (see the top of this file). */
export function formatDate(date: Date, format: string, locale?: string): string {
  return tokenize(format)
    .map((token) => (token.literal ? token.value : formatToken(date, token.value, locale)))
    .join('');
}

/**
 * A time of day formatted with a time format. It is set on a fixed winter day, so a
 * daylight-saving change today can't shift it (02:30 stays 02:30).
 */
export function formatTime(time: TimeOfDay, format: string, locale?: string): string {
  return formatDate(makeDate(2000, 1, 3, time), format, locale);
}

/* ------------------------------------------------------------------------------------------ */
/* Parse                                                                                        */
/* ------------------------------------------------------------------------------------------ */

interface Parsed {
  year?: number;
  month?: number;
  day?: number;
  weekday?: number;
  week?: number;
  hour?: number;
  hour12?: number;
  meridiem?: 0 | 1;
  minute?: number;
  second?: number;
  millisecond?: number;
}

interface TokenParser {
  pattern: string;
  apply: (match: string, parsed: Parsed) => boolean;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Literal text; a space also matches the no-break spaces Intl puts into times. */
function literalPattern(text: string): string {
  return escapeRegExp(text).replace(/ /g, '[ \\u00a0\\u202f]');
}

function namesPattern(names: string[]): string {
  return [...names]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp)
    .join('|');
}

function nameIndex(names: string[], match: string): number {
  const lower = match.toLocaleLowerCase();
  return names.findIndex((name) => name.toLocaleLowerCase() === lower);
}

function digits(n: number, exact: number | undefined, range: string): string {
  return n >= 2 && exact ? `\\d{${exact}}` : `\\d{${range}}`;
}

function numberParser(pattern: string, set: (value: number, parsed: Parsed) => void): TokenParser {
  return {
    pattern,
    apply: (match, parsed) => {
      set(Number(match), parsed);
      return true;
    },
  };
}

function tokenParser(token: string, locale?: string): TokenParser {
  const n = token.length;
  switch (token[0]) {
    case 'y':
      if (n === 2)
        return numberParser('\\d{2,4}', (v, p) => {
          // Luxon: two-digit years above 60 are in the 1900s; longer years are taken as typed.
          p.year = v > 99 ? v : v > 60 ? 1900 + v : 2000 + v;
        });
      return numberParser(n === 1 ? '\\d{1,6}' : `\\d{${n}}`, (v, p) => (p.year = v));
    case 'M':
    case 'L': {
      if (n <= 2) return numberParser(digits(n, 2, '1,2'), (v, p) => (p.month = v));
      // Both forms are accepted: the format's own first.
      const primary = monthNames(locale, nameStyle(n), token[0] === 'M' ? 'format' : 'standalone');
      const secondary = monthNames(locale, nameStyle(n), token[0] === 'M' ? 'standalone' : 'format');
      return {
        pattern: namesPattern(Array.from(new Set([...primary, ...secondary]))),
        apply: (match, parsed) => {
          const index = nameIndex(primary, match);
          parsed.month = (index !== -1 ? index : nameIndex(secondary, match)) + 1;
          return parsed.month > 0;
        },
      };
    }
    case 'd':
      return numberParser(digits(n, 2, '1,2'), (v, p) => (p.day = v));
    case 'E':
    case 'c': {
      if (n <= 2) return numberParser('[1-7]', (v, p) => (p.weekday = v));
      const names = weekdayNames(locale, nameStyle(n));
      return {
        pattern: namesPattern(names),
        apply: (match, parsed) => {
          parsed.weekday = nameIndex(names, match) + 1;
          return parsed.weekday > 0;
        },
      };
    }
    case 'W':
      return numberParser(digits(n, 2, '1,2'), (v, p) => (p.week = v));
    case 'H':
      return numberParser(digits(n, 2, '1,2'), (v, p) => (p.hour = v));
    case 'h':
      return numberParser(digits(n, 2, '1,2'), (v, p) => (p.hour12 = v));
    case 'm':
      return numberParser(digits(n, 2, '1,2'), (v, p) => (p.minute = v));
    case 's':
      return numberParser(digits(n, 2, '1,2'), (v, p) => (p.second = v));
    case 'S':
      return numberParser(n >= 3 ? '\\d{3}' : '\\d{1,3}', (v, p) => (p.millisecond = v));
    case 'a': {
      const names = meridiems(locale);
      const all = Array.from(new Set([...names, 'AM', 'PM']));
      return {
        pattern: namesPattern(all),
        apply: (match, parsed) => {
          const index = nameIndex(names, match);
          parsed.meridiem = (index !== -1 ? index : match.toUpperCase() === 'PM' ? 1 : 0) as 0 | 1;
          return true;
        },
      };
    }
    default:
      return { pattern: literalPattern(token), apply: () => true };
  }
}

const parserCache = new Map<string, { regex: RegExp; parsers: TokenParser[] }>();

function compile(format: string, locale?: string): { regex: RegExp; parsers: TokenParser[] } {
  const key = `${locale ?? ''}|${format}`;
  let compiled = parserCache.get(key);
  if (!compiled) {
    const parsers: TokenParser[] = [];
    let source = '';
    for (const token of tokenize(format)) {
      if (token.literal) {
        source += literalPattern(token.value);
      } else {
        const parser = tokenParser(token.value, locale);
        parsers.push(parser);
        source += `(${parser.pattern})`;
      }
    }
    compiled = { regex: new RegExp(`^${source}$`, 'i'), parsers };
    parserCache.set(key, compiled);
  }
  return compiled;
}

const UNIT_ORDER = ['year', 'month', 'day', 'hour', 'minute', 'second', 'millisecond'] as const;

/**
 * Parses `text` written in `format`. Returns null when the text does not match the format or
 * names a day or time that does not exist (February 30, 25:00, or a local time skipped by a
 * daylight-saving change). As in Luxon, units above the largest one in the format come from
 * `now` and the units below it start at their minimum: `HH:mm` gives today at that time,
 * `yyyy/LL` the 1st of that month.
 */
export function parseDate(text: string, format: string, locale?: string, now: Date = new Date()): Date | null {
  const fields = parseFields(text, format, locale, now);
  if (!fields) return null;
  const { year, month, day, hour, minute, second, millisecond } = fields;
  const date = makeDate(year, month, day, { hour, minute, second, millisecond });
  // A local time in a daylight-saving gap (02:30 on the spring-forward night) doesn't exist: Date
  // moves it on (to 03:30), so the fields read back differ. Date-only formats compare the day
  // alone, since a zone whose gap starts at midnight still has that day.
  const timeDiffers =
    hasTimeTokens(format) &&
    (date.getHours() !== hour ||
      date.getMinutes() !== minute ||
      date.getSeconds() !== second ||
      date.getMilliseconds() !== millisecond);
  if (date.getFullYear() !== year || date.getMonth() + 1 !== month || date.getDate() !== day || timeDiffers) {
    return null;
  }
  if (fields.weekday !== undefined && fields.weekday !== isoWeekday(date)) return null;
  return date;
}

function hasTimeTokens(format: string): boolean {
  return tokenize(format).some((token) => !token.literal && TIME_TOKEN.test(token.value));
}

interface Fields extends TimeOfDay {
  year: number;
  month: number;
  day: number;
  weekday?: number;
}

/** The parsed and completed units of `text`, validated; null when it does not match. */
function parseFields(text: string, format: string, locale: string | undefined, now: Date): Fields | null {
  if (!text) return null;
  const { regex, parsers } = compile(format, locale);
  const match = regex.exec(text.trim());
  if (!match) return null;
  const parsed: Parsed = {};
  for (let i = 0; i < parsers.length; i++) {
    if (!parsers[i]!.apply(match[i + 1]!, parsed)) return null;
  }
  if (parsed.hour12 !== undefined) {
    if (parsed.hour12 < 1 || parsed.hour12 > 12) return null;
    if (parsed.hour === undefined) {
      parsed.hour = parsed.meridiem === undefined ? parsed.hour12 : (parsed.hour12 % 12) + (parsed.meridiem ? 12 : 0);
    }
  } else if (parsed.meridiem !== undefined && parsed.hour !== undefined && parsed.hour < 12 && parsed.meridiem === 1) {
    parsed.hour += 12;
  }
  const current: Record<(typeof UNIT_ORDER)[number], number> = {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
    hour: now.getHours(),
    minute: now.getMinutes(),
    second: now.getSeconds(),
    millisecond: now.getMilliseconds(),
  };
  const minimum = { year: 0, month: 1, day: 1, hour: 0, minute: 0, second: 0, millisecond: 0 };
  const values = { ...minimum };
  let found = false;
  for (const unit of UNIT_ORDER) {
    const value = parsed[unit];
    if (value !== undefined) {
      found = true;
      values[unit] = value;
    } else {
      values[unit] = found ? minimum[unit] : current[unit];
    }
  }
  const { year, month, day, hour, minute, second, millisecond } = values;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  if (hour > 23 || minute > 59 || second > 59 || millisecond > 999) return null;
  if (parsed.week !== undefined && (parsed.week < 1 || parsed.week > 53)) return null;
  return { year, month, day, hour, minute, second, millisecond, weekday: parsed.weekday };
}

/**
 * Parses a time of day written in `format`; null when it does not match. The time is read as
 * written, without a day, so a daylight-saving change today can't shift it.
 */
export function parseTime(text: string | undefined, format: string, locale?: string): TimeOfDay | null {
  const fields = text ? parseFields(text, format, locale, new Date()) : null;
  if (!fields) return null;
  return { hour: fields.hour, minute: fields.minute, second: fields.second, millisecond: fields.millisecond };
}

/* ------------------------------------------------------------------------------------------ */
/* ISO                                                                                          */
/* ------------------------------------------------------------------------------------------ */

/** `2026-07-05` */
export function toISODate(date: Date | null | undefined): string | undefined {
  return date ? `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}` : undefined;
}

/** `13:07:04.000+02:00`, like Luxon's `toISOTime()` (with the local offset). */
export function toISOTime(date: Date | null | undefined): string | undefined {
  if (!date) return undefined;
  const offset = -date.getTimezoneOffset();
  const zone =
    offset === 0
      ? 'Z'
      : `${offset > 0 ? '+' : '-'}${pad(Math.floor(Math.abs(offset) / 60), 2)}:${pad(Math.abs(offset) % 60, 2)}`;
  return `${pad(date.getHours(), 2)}:${pad(date.getMinutes(), 2)}:${pad(date.getSeconds(), 2)}.${pad(date.getMilliseconds(), 3)}${zone}`;
}
