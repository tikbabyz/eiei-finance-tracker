import { describe, it, expect } from 'vitest';
import {
  addDays,
  clampDayOfMonth,
  formatDateDDMMYYYY,
  formatLocalDate,
  formatRelativeThaiDate,
  formatThaiDateAD,
  formatThaiMonthAD,
  generateId,
  getCurrentMonthString,
  getDaysInMonth,
  getTodayDateString,
  isValidCalendarDate,
  isValidMonthString,
  parseDDMMYYYYToISO,
  parseLocalDate,
  round2,
  stepMonth,
} from '../../src/utils/dateUtils';

describe('dateUtils', () => {
  it('formatLocalDate, getTodayDateString, and getCurrentMonthString format local calendar dates without UTC drift', () => {
    const sample = new Date(2026, 0, 5, 0, 15, 0); // Jan 5, 2026 00:15 local time
    expect(formatLocalDate(sample)).toBe('2026-01-05');
    expect(getTodayDateString(sample)).toBe('2026-01-05');
    expect(getCurrentMonthString(sample)).toBe('2026-01');
  });

  it('getDaysInMonth handles leap years, century years, and invalid months accurately', () => {
    expect(getDaysInMonth(2024, 2)).toBe(29); // divisible by 4
    expect(getDaysInMonth(2026, 2)).toBe(28); // common year
    expect(getDaysInMonth(1900, 2)).toBe(28); // century non-leap
    expect(getDaysInMonth(2000, 2)).toBe(29); // 400-year leap
    expect(getDaysInMonth(2026, 4)).toBe(30);
    expect(getDaysInMonth(2026, 12)).toBe(31);
    expect(getDaysInMonth(2026, 0)).toBe(0);
    expect(getDaysInMonth(2026, 13)).toBe(0);
  });

  it('clampDayOfMonth clamps out-of-range days into [1..daysInMonth]', () => {
    expect(clampDayOfMonth(2026, 2, 31)).toBe(28);
    expect(clampDayOfMonth(2024, 2, 31)).toBe(29);
    expect(clampDayOfMonth(2026, 4, 31)).toBe(30);
    expect(clampDayOfMonth(2026, 10, 0)).toBe(1);
    expect(clampDayOfMonth(2026, 10, -5)).toBe(1);
    expect(clampDayOfMonth(2026, 10, 15)).toBe(15);
  });

  it('isValidMonthString and isValidCalendarDate validate strict calendar ranges', () => {
    expect(isValidMonthString('2026-01')).toBe(true);
    expect(isValidMonthString('2026-12')).toBe(true);
    expect(isValidMonthString('2026-00')).toBe(false);
    expect(isValidMonthString('2026-13')).toBe(false);
    expect(isValidMonthString('2026-1')).toBe(false);

    expect(isValidCalendarDate('2024-02-29')).toBe(true);
    expect(isValidCalendarDate('2026-02-29')).toBe(false);
    expect(isValidCalendarDate('2026-04-31')).toBe(false);
    expect(isValidCalendarDate('2026-13-01')).toBe(false);
    expect(isValidCalendarDate('not-a-date')).toBe(false);
  });

  it('parseLocalDate produces local midnight and throws on invalid dates', () => {
    const parsed = parseLocalDate('2026-12-17');
    expect(parsed.getFullYear()).toBe(2026);
    expect(parsed.getMonth()).toBe(11);
    expect(parsed.getDate()).toBe(17);
    expect(parsed.getHours()).toBe(0);
    expect(parsed.getMinutes()).toBe(0);

    expect(() => parseLocalDate('2026-02-30')).toThrow();
  });

  it('stepMonth performs exact month arithmetic across year boundaries', () => {
    expect(stepMonth('2026-12', 1)).toBe('2027-01');
    expect(stepMonth('2026-01', -1)).toBe('2025-12');
    expect(stepMonth('2026-06', 18)).toBe('2027-12');
    expect(stepMonth('2026-06', -18)).toBe('2024-12');
    expect(stepMonth('2026-06', 0)).toBe('2026-06');
    expect(() => stepMonth('2026-13', 1)).toThrow();
  });

  it('addDays crosses month, leap-year, and year boundaries accurately', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('formatDateDDMMYYYY and parseDDMMYYYYToISO convert dd/mm/yyyy strictly and reject invalid dates', () => {
    expect(formatDateDDMMYYYY('2026-12-18')).toBe('18/12/2026');
    expect(formatDateDDMMYYYY('2026-01-05')).toBe('05/01/2026');
    expect(formatDateDDMMYYYY('2024-02-29')).toBe('29/02/2024');
    // Invalid ISO dates returned unchanged
    expect(formatDateDDMMYYYY('2026-02-29')).toBe('2026-02-29');
    expect(formatDateDDMMYYYY('not-a-date')).toBe('not-a-date');
    expect(formatDateDDMMYYYY('')).toBe('');

    expect(parseDDMMYYYYToISO('18/12/2026')).toBe('2026-12-18');
    expect(parseDDMMYYYYToISO('8/1/2026')).toBe('2026-01-08');
    expect(parseDDMMYYYYToISO('  05/04/2026  ')).toBe('2026-04-05');
    expect(parseDDMMYYYYToISO('29/02/2024')).toBe('2024-02-29');

    // Invalid calendar dates & malformed formats return null
    expect(parseDDMMYYYYToISO('29/02/2026')).toBeNull();
    expect(parseDDMMYYYYToISO('31/04/2026')).toBeNull();
    expect(parseDDMMYYYYToISO('18/13/2026')).toBeNull();
    expect(parseDDMMYYYYToISO('00/12/2026')).toBeNull();
    expect(parseDDMMYYYYToISO('2026-12-18')).toBeNull();
    expect(parseDDMMYYYYToISO('')).toBeNull();
  });

  it('Thai AD formatters format dates, months, and relative labels cleanly', () => {
    expect(formatThaiDateAD('2026-12-17')).toBe('17 ธ.ค. 2026');
    expect(formatThaiDateAD('2026-01-01')).toBe('1 ม.ค. 2026');
    expect(formatThaiMonthAD('2026-12')).toBe('ธันวาคม 2026');
    expect(formatThaiMonthAD('2026-05')).toBe('พฤษภาคม 2026');

    expect(formatRelativeThaiDate('2026-12-17', '2026-12-17')).toBe('วันนี้');
    expect(formatRelativeThaiDate('2026-12-16', '2026-12-17')).toBe('เมื่อวาน');
    expect(formatRelativeThaiDate('2026-12-18', '2026-12-17')).toBe('พรุ่งนี้');
    expect(formatRelativeThaiDate('2026-12-25', '2026-12-17')).toBe('25 ธ.ค. 2026');
  });

  it('round2 eliminates floating-point drift, negative-number bias, and -0', () => {
    expect(round2(0.1 + 0.2)).toBe(0.3);
    expect(round2(1.005)).toBe(1.01);
    expect(round2(-1.005)).toBe(-1.01);
    expect(Object.is(round2(-0), 0)).toBe(true);
    expect(Object.is(round2(-0.0001), 0)).toBe(true);
    expect(round2(Number.NaN)).toBe(0);
    expect(round2(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('generateId generates unique RFC 4122 v4 UUIDs', () => {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const id1 = generateId();
    const id2 = generateId();
    expect(id1).toMatch(uuidRegex);
    expect(id2).toMatch(uuidRegex);
    expect(id1).not.toBe(id2);
  });
});
