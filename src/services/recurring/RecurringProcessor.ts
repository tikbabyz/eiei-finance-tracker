import { RecurringTransaction } from '../../types/recurringTransaction';
import { CreateTransactionDTO } from '../../types/transaction';
import {
  addDays,
  clampDayOfMonth,
  getTodayDateString,
  isValidCalendarDate,
  isValidMonthString,
  parseLocalDate,
  round2,
  stepMonth,
} from '../../utils/dateUtils';

export interface RecurringProcessResult {
  generatedTransactions: CreateTransactionDTO[];
  updatedRecurringList: RecurringTransaction[];
}

const MAX_OCCURRENCES_PER_RUN = 366;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function pad4(value: number): string {
  return String(value).padStart(4, '0');
}

export class RecurringProcessor {
  /**
   * คำนวณรายการวันที่ครบกำหนดทั้งหมดที่ยังไม่ได้ประมวลผลของรายการประจำ (Multi-Period Catch-up)
   * - รับประกันทุกวันที่อยู่ในช่วง [startDate, min(currentDateStr, endDate)]
   * - รับประกันทุกวันที่มากกว่า lastProcessedDate (Idempotent)
   * - จำกัดไม่เกิน maxOccurrences รายการต่อรอบเพื่อป้องกัน infinite loop
   */
  public static getDueDates(
    recurring: RecurringTransaction,
    currentDateStr: string = getTodayDateString(),
    maxOccurrences: number = MAX_OCCURRENCES_PER_RUN
  ): string[] {
    if (!recurring.isActive) return [];
    if (!isValidCalendarDate(currentDateStr) || !isValidCalendarDate(recurring.startDate)) {
      return [];
    }
    if (recurring.endDate && !isValidCalendarDate(recurring.endDate)) {
      return [];
    }

    const upperBound =
      recurring.endDate && recurring.endDate < currentDateStr
        ? recurring.endDate
        : currentDateStr;

    if (upperBound < recurring.startDate) {
      return [];
    }

    const lastProcessed =
      recurring.lastProcessedDate && isValidCalendarDate(recurring.lastProcessedDate)
        ? recurring.lastProcessedDate
        : undefined;

    if (lastProcessed && lastProcessed >= upperBound) {
      return [];
    }

    const dueDates: string[] = [];

    switch (recurring.frequency) {
      case 'daily': {
        let cursor = lastProcessed ? addDays(lastProcessed, 1) : recurring.startDate;
        if (cursor < recurring.startDate) {
          cursor = recurring.startDate;
        }
        while (cursor <= upperBound && dueDates.length < maxOccurrences) {
          dueDates.push(cursor);
          cursor = addDays(cursor, 1);
        }
        break;
      }

      case 'weekly': {
        const targetDayOfWeek = recurring.dayOfWeek !== undefined ? recurring.dayOfWeek : 1; // Default: จันทร์
        let searchStart = lastProcessed ? addDays(lastProcessed, 1) : recurring.startDate;
        if (searchStart < recurring.startDate) {
          searchStart = recurring.startDate;
        }

        const startDow = parseLocalDate(searchStart).getDay();
        const offsetDays = (targetDayOfWeek - startDow + 7) % 7;
        let cursor = addDays(searchStart, offsetDays);

        while (cursor <= upperBound && dueDates.length < maxOccurrences) {
          dueDates.push(cursor);
          cursor = addDays(cursor, 7);
        }
        break;
      }

      case 'monthly': {
        const targetDay = recurring.dayOfMonth ?? 1;
        let monthCursor =
          lastProcessed && lastProcessed >= recurring.startDate
            ? stepMonth(lastProcessed.slice(0, 7), 1)
            : recurring.startDate.slice(0, 7);
        const upperMonth = upperBound.slice(0, 7);

        while (monthCursor <= upperMonth && dueDates.length < maxOccurrences) {
          const year = Number.parseInt(monthCursor.slice(0, 4), 10);
          const month = Number.parseInt(monthCursor.slice(5, 7), 10);
          const effectiveDay = clampDayOfMonth(year, month, targetDay);
          const candidate = `${pad4(year)}-${pad2(month)}-${pad2(effectiveDay)}`;

          if (candidate > upperBound) {
            break;
          }

          if (candidate >= recurring.startDate && (!lastProcessed || candidate > lastProcessed)) {
            dueDates.push(candidate);
          }

          monthCursor = stepMonth(monthCursor, 1);
        }
        break;
      }

      case 'yearly': {
        const targetMonth = recurring.monthOfYear ?? 1;
        const targetDay = recurring.dayOfMonth ?? 1;
        const startYear =
          lastProcessed && lastProcessed >= recurring.startDate
            ? Number.parseInt(lastProcessed.slice(0, 4), 10) + 1
            : Number.parseInt(recurring.startDate.slice(0, 4), 10);
        const endYear = Number.parseInt(upperBound.slice(0, 4), 10);

        for (let year = startYear; year <= endYear && dueDates.length < maxOccurrences; year++) {
          const effectiveDay = clampDayOfMonth(year, targetMonth, targetDay);
          const candidate = `${pad4(year)}-${pad2(targetMonth)}-${pad2(effectiveDay)}`;

          if (candidate > upperBound) {
            break;
          }

          if (candidate >= recurring.startDate && (!lastProcessed || candidate > lastProcessed)) {
            dueDates.push(candidate);
          }
        }
        break;
      }

      default:
        break;
    }

    return dueDates;
  }

  /**
   * ตรวจสอบว่ารายการประจำมีรอบที่ถึงกำหนดต้องสร้างรายการ ณ วันที่ระบุหรือไม่ (Idempotent)
   */
  public static isDue(
    recurring: RecurringTransaction,
    currentDateStr: string = getTodayDateString()
  ): boolean {
    return this.getDueDates(recurring, currentDateStr, 1).length > 0;
  }

  /**
   * คำนวณวันที่ของรายการธุรกรรมที่สร้างขึ้น (ใช้ clampDayOfMonth ป้องกันวันที่ไม่ valid)
   */
  public static calculateTransactionDate(
    recurring: RecurringTransaction,
    currentDateStr: string = getTodayDateString()
  ): string {
    const dueDates = this.getDueDates(recurring, currentDateStr, MAX_OCCURRENCES_PER_RUN);
    if (dueDates.length > 0) {
      return dueDates[dueDates.length - 1];
    }

    if (!isValidCalendarDate(currentDateStr)) {
      return currentDateStr;
    }

    const year = Number.parseInt(currentDateStr.slice(0, 4), 10);
    const month = Number.parseInt(currentDateStr.slice(5, 7), 10);

    if (recurring.frequency === 'monthly') {
      const targetDay = recurring.dayOfMonth ?? 1;
      const effectiveDay = clampDayOfMonth(year, month, targetDay);
      return `${pad4(year)}-${pad2(month)}-${pad2(effectiveDay)}`;
    }

    if (recurring.frequency === 'yearly') {
      const targetMonth = recurring.monthOfYear ?? 1;
      const targetDay = recurring.dayOfMonth ?? 1;
      const effectiveDay = clampDayOfMonth(year, targetMonth, targetDay);
      return `${pad4(year)}-${pad2(targetMonth)}-${pad2(effectiveDay)}`;
    }

    if (recurring.frequency === 'weekly') {
      const targetDow = recurring.dayOfWeek !== undefined ? recurring.dayOfWeek : 1;
      const curDow = parseLocalDate(currentDateStr).getDay();
      const diffBack = (curDow - targetDow + 7) % 7;
      return addDays(currentDateStr, -diffBack);
    }

    return currentDateStr;
  }

  /**
   * คืนรายการวันที่ที่รายการประจำกำหนดจะเกิดภายในเดือนที่ระบุ (สำหรับปฏิทิน Planner)
   */
  public static getScheduledDatesInMonth(
    recurring: RecurringTransaction,
    monthStr: string
  ): string[] {
    if (!recurring.isActive || !isValidMonthString(monthStr)) return [];
    if (!isValidCalendarDate(recurring.startDate)) return [];

    const year = Number.parseInt(monthStr.slice(0, 4), 10);
    const month = Number.parseInt(monthStr.slice(5, 7), 10);
    const monthStart = `${pad4(year)}-${pad2(month)}-01`;
    const monthEnd = `${pad4(year)}-${pad2(month)}-${pad2(clampDayOfMonth(year, month, 31))}`;

    const effectiveStart = recurring.startDate > monthStart ? recurring.startDate : monthStart;
    const effectiveEnd =
      recurring.endDate && recurring.endDate < monthEnd ? recurring.endDate : monthEnd;

    if (effectiveEnd < effectiveStart) return [];

    // ใช้ virtual recurring ที่ยังไม่ได้ประมวลผล โดยตั้ง startDate/endDate ให้อยู่ภายในเดือนเป้าหมาย
    const scoped: RecurringTransaction = {
      ...recurring,
      startDate: effectiveStart,
      endDate: effectiveEnd,
      lastProcessedDate: undefined,
    };

    return this.getDueDates(scoped, effectiveEnd, 31);
  }

  /**
   * ประมวลผลรายการประจำทั้งหมดเทียบกับวันที่ปัจจุบัน (รองรับ Multi-Period Catch-up)
   */
  public static processDueRecurring(
    recurringList: RecurringTransaction[],
    currentDateStr: string = getTodayDateString()
  ): RecurringProcessResult {
    const generatedTransactions: CreateTransactionDTO[] = [];
    const updatedRecurringList: RecurringTransaction[] = [];

    for (const rec of recurringList) {
      const dueDates = this.getDueDates(rec, currentDateStr, MAX_OCCURRENCES_PER_RUN);
      if (dueDates.length > 0) {
        for (const txDate of dueDates) {
          generatedTransactions.push({
            type: rec.type,
            amount: round2(rec.amount),
            categoryId: rec.categoryId,
            date: txDate,
            description: `${rec.name} [รายการประจำ]`,
          });
        }

        updatedRecurringList.push({
          ...rec,
          lastProcessedDate: dueDates[dueDates.length - 1],
          updatedAt: new Date().toISOString(),
        });
      } else {
        updatedRecurringList.push(rec);
      }
    }

    return {
      generatedTransactions,
      updatedRecurringList,
    };
  }
}
