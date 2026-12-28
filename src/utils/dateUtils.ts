import type { Locale } from '../types/storage';

const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
] as const;

const THAI_MONTHS_FULL = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
] as const;

const EN_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const EN_MONTHS_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_REGEX = /^(\d{4})-(\d{2})$/;
const DDMMYYYY_REGEX = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function pad4(value: number): string {
  return String(value).padStart(4, '0');
}

/**
 * Format a Date object into YYYY-MM-DD using local calendar components (no UTC shift).
 */
export function formatLocalDate(date: Date): string {
  return `${pad4(date.getFullYear())}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * Return today's date as YYYY-MM-DD in local time.
 */
export function getTodayDateString(now: Date = new Date()): string {
  return formatLocalDate(now);
}

/**
 * Return current month as YYYY-MM in local time.
 */
export function getCurrentMonthString(now: Date = new Date()): string {
  return `${pad4(now.getFullYear())}-${pad2(now.getMonth() + 1)}`;
}

/**
 * Return the number of days in the specified 1-based month (1..12) of the given year.
 */
export function getDaysInMonth(year: number, month1Based: number): number {
  if (!Number.isInteger(year) || !Number.isInteger(month1Based) || month1Based < 1 || month1Based > 12) {
    return 0;
  }
  const date = new Date(0);
  date.setFullYear(year, month1Based, 0);
  return date.getDate();
}

/**
 * Clamp a day-of-month to the valid [1..daysInMonth] range for the given year & 1-based month.
 */
export function clampDayOfMonth(year: number, month1Based: number, day: number): number {
  const maxDays = getDaysInMonth(year, month1Based);
  if (maxDays <= 0) {
    return 1;
  }
  return Math.min(Math.max(1, Math.trunc(day)), maxDays);
}

/**
 * Validate YYYY-MM string (strictly rejects months outside 01..12).
 */
export function isValidMonthString(monthStr: string): boolean {
  const match = MONTH_REGEX.exec(monthStr);
  if (!match) return false;
  const month = Number.parseInt(match[2], 10);
  return month >= 1 && month <= 12;
}

/**
 * Validate YYYY-MM-DD string as a real calendar date (rejects e.g. 2026-02-29, 2026-04-31, 2026-13-01).
 */
export function isValidCalendarDate(dateStr: string): boolean {
  const match = DATE_REGEX.exec(dateStr);
  if (!match) return false;

  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);

  if (month < 1 || month > 12) return false;
  const maxDay = getDaysInMonth(year, month);
  return day >= 1 && day <= maxDay;
}

/**
 * Parse a valid YYYY-MM-DD string into a Date set to local midnight (00:00:00.000).
 */
export function parseLocalDate(dateStr: string): Date {
  if (!isValidCalendarDate(dateStr)) {
    throw new Error(`Invalid calendar date: "${dateStr}"`);
  }
  const [year, month, day] = dateStr.split('-').map((part) => Number.parseInt(part, 10));
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(0, 0, 0, 0);
  return date;
}

/**
 * Exact YYYY-MM month stepping arithmetic without Date/UTC timezone drift.
 */
export function stepMonth(monthStr: string, delta: number): string {
  if (!isValidMonthString(monthStr)) {
    throw new Error(`Invalid month string: "${monthStr}"`);
  }
  const [yearStr, monthPart] = monthStr.split('-');
  const year = Number.parseInt(yearStr, 10);
  const monthIndex = Number.parseInt(monthPart, 10) - 1;
  const totalMonths = year * 12 + monthIndex + Math.trunc(delta);
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = ((totalMonths % 12) + 12) % 12 + 1;
  return `${pad4(nextYear)}-${pad2(nextMonth)}`;
}

/**
 * Add (or subtract) days to a valid YYYY-MM-DD string and return a YYYY-MM-DD string in local time.
 */
export function addDays(dateStr: string, days: number): string {
  const date = parseLocalDate(dateStr);
  date.setDate(date.getDate() + Math.trunc(days));
  return formatLocalDate(date);
}

/**
 * Format YYYY-MM-DD as dd/mm/yyyy, e.g. "2026-12-18" -> "18/12/2026".
 * Returns the original string unchanged if it is not a valid calendar date.
 */
export function formatDateDDMMYYYY(isoDate: string): string {
  if (!isValidCalendarDate(isoDate)) {
    return isoDate;
  }
  const [year, month, day] = isoDate.split('-');
  return `${day}/${month}/${year}`;
}

/**
 * Parse dd/mm/yyyy (or d/m/yyyy) into a strict YYYY-MM-DD calendar date string, or null if invalid.
 */
export function parseDDMMYYYYToISO(input: string): string | null {
  const trimmed = input.trim();
  const match = DDMMYYYY_REGEX.exec(trimmed);
  if (!match) return null;

  const day = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const year = Number.parseInt(match[3], 10);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const iso = `${pad4(year)}-${pad2(month)}-${pad2(day)}`;
  return isValidCalendarDate(iso) ? iso : null;
}

/**
 * Format YYYY-MM-DD as Thai short date in AD year, e.g. "17 ธ.ค. 2026".
 */
export function formatThaiDateAD(dateStr: string): string {
  if (!isValidCalendarDate(dateStr)) {
    return dateStr;
  }
  const [yearStr, monthStr, dayStr] = dateStr.split('-');
  const monthIdx = Number.parseInt(monthStr, 10) - 1;
  const dayNum = Number.parseInt(dayStr, 10);
  return `${dayNum} ${THAI_MONTHS_SHORT[monthIdx]} ${yearStr}`;
}

/**
 * Format YYYY-MM as full Thai month name in AD year, e.g. "ธันวาคม 2026".
 */
export function formatThaiMonthAD(monthStr: string): string {
  if (!isValidMonthString(monthStr)) {
    return monthStr;
  }
  const [yearStr, monthPart] = monthStr.split('-');
  const monthIdx = Number.parseInt(monthPart, 10) - 1;
  return `${THAI_MONTHS_FULL[monthIdx]} ${yearStr}`;
}

/**
 * Format YYYY-MM-DD relative to todayStr ("วันนี้", "เมื่อวาน", "พรุ่งนี้", or "17 ธ.ค. 2026").
 */
export function formatRelativeThaiDate(dateStr: string, todayStr: string = getTodayDateString()): string {
  if (!isValidCalendarDate(dateStr)) {
    return dateStr;
  }
  if (isValidCalendarDate(todayStr)) {
    if (dateStr === todayStr) return 'วันนี้';
    if (dateStr === addDays(todayStr, -1)) return 'เมื่อวาน';
    if (dateStr === addDays(todayStr, 1)) return 'พรุ่งนี้';
  }
  return formatThaiDateAD(dateStr);
}

/**
 * Format YYYY-MM-DD as localized short date in AD year, e.g. "28 ธ.ค. 2026" (th) or "28 Dec 2026" (en).
 */
export function formatLocalizedDate(dateStr: string, locale: Locale): string {
  if (!isValidCalendarDate(dateStr)) {
    return dateStr;
  }
  if (locale === 'en') {
    const [yearStr, monthStr, dayStr] = dateStr.split('-');
    const monthIdx = Number.parseInt(monthStr, 10) - 1;
    const dayNum = Number.parseInt(dayStr, 10);
    return `${dayNum} ${EN_MONTHS_SHORT[monthIdx]} ${yearStr}`;
  }
  return formatThaiDateAD(dateStr);
}

/**
 * Format YYYY-MM as localized full month name in AD year, e.g. "ธันวาคม 2026" (th) or "December 2026" (en).
 */
export function formatLocalizedMonth(monthStr: string, locale: Locale): string {
  if (!isValidMonthString(monthStr)) {
    return monthStr;
  }
  if (locale === 'en') {
    const [yearStr, monthPart] = monthStr.split('-');
    const monthIdx = Number.parseInt(monthPart, 10) - 1;
    return `${EN_MONTHS_FULL[monthIdx]} ${yearStr}`;
  }
  return formatThaiMonthAD(monthStr);
}

/**
 * Format YYYY-MM as localized short month name in AD year, e.g. "ธ.ค. 2026" (th) or "Dec 2026" (en).
 */
export function formatLocalizedShortMonth(monthStr: string, locale: Locale): string {
  if (!isValidMonthString(monthStr)) {
    return monthStr;
  }
  const [yearStr, monthPart] = monthStr.split('-');
  const monthIdx = Number.parseInt(monthPart, 10) - 1;
  if (locale === 'en') {
    return `${EN_MONTHS_SHORT[monthIdx]} ${yearStr}`;
  }
  return `${THAI_MONTHS_SHORT[monthIdx]} ${yearStr}`;
}

/**
 * Format YYYY-MM-DD relative to todayStr in Thai or English, falling back to formatLocalizedDate.
 */
export function formatLocalizedRelativeDate(
  dateStr: string,
  locale: Locale,
  todayStr: string = getTodayDateString()
): string {
  if (!isValidCalendarDate(dateStr)) {
    return dateStr;
  }
  if (isValidCalendarDate(todayStr)) {
    if (dateStr === todayStr) return locale === 'en' ? 'Today' : 'วันนี้';
    if (dateStr === addDays(todayStr, -1)) return locale === 'en' ? 'Yesterday' : 'เมื่อวาน';
    if (dateStr === addDays(todayStr, 1)) return locale === 'en' ? 'Tomorrow' : 'พรุ่งนี้';
  }
  return formatLocalizedDate(dateStr, locale);
}

/**
 * Round to 2 decimal places without negative-number bias, normalizing -0 to 0.
 */
export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round((value + Number.EPSILON * Math.sign(value)) * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Generate a RFC 4122 v4 UUID using crypto.randomUUID with a safe fallback.
 */
export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
