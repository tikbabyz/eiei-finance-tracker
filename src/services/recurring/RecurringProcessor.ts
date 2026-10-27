import { RecurringTransaction } from '../../types/recurringTransaction';
import { CreateTransactionDTO, Transaction } from '../../types/transaction';

export interface RecurringProcessResult {
  generatedTransactions: CreateTransactionDTO[];
  updatedRecurringList: RecurringTransaction[];
}

export class RecurringProcessor {
  /**
   * ตรวจสอบว่ารายการประจำถึงกำหนดต้องสร้างรายการในวันที่ระบุหรือไม่ (Idempotent)
   */
  public static isDue(recurring: RecurringTransaction, currentDateStr: string): boolean {
    if (!recurring.isActive) return false;

    // ตรวจสอบช่วงวันที่มีผล
    if (currentDateStr < recurring.startDate) return false;
    if (recurring.endDate && currentDateStr > recurring.endDate) return false;

    const [currentYearStr, currentMonthStr, currentDayStr] = currentDateStr.split('-');
    const currentYear = parseInt(currentYearStr, 10);
    const currentMonth = parseInt(currentMonthStr, 10);
    const currentDay = parseInt(currentDayStr, 10);

    const last = recurring.lastProcessedDate;

    switch (recurring.frequency) {
      case 'daily': {
        // รายวัน: ถ้ายังไม่ได้ประมวลผลวันนี้ ถือว่าถึงกำหนด
        return !last || last < currentDateStr;
      }

      case 'monthly': {
        // รายเดือน: กำหนดวันที่ในเดือน (เช่น วันที่ 25 หรือวันที่ 1)
        const targetDay = recurring.dayOfMonth || 1;
        // หาจำนวนวันสูงสุดในเดือนปัจจุบัน
        const daysInCurrentMonth = new Date(currentYear, currentMonth, 0).getDate();
        const effectiveDay = Math.min(targetDay, daysInCurrentMonth);

        // วันที่ครบกำหนดของเดือนปัจจุบัน
        const dueFormatted = `${currentYearStr}-${String(currentMonth).padStart(2, '0')}-${String(effectiveDay).padStart(2, '0')}`;

        // ถึงกำหนดก็ต่อเมื่อวันที่ปัจจุบัน >= วันที่กำหนดของเดือนนี้
        if (currentDateStr < dueFormatted) return false;

        // และยังไม่เคยประมวลผลในเดือนนี้
        const currentYearMonth = `${currentYearStr}-${String(currentMonth).padStart(2, '0')}`;
        const alreadyProcessedThisMonth = last && last.startsWith(currentYearMonth);
        return !alreadyProcessedThisMonth;
      }

      case 'weekly': {
        // รายสัปดาห์: ถ้าไม่มีการประมวลผลในช่วง 7 วันที่ผ่านมา และถึงวันที่ในสัปดาห์
        const curDate = new Date(`${currentDateStr}T00:00:00.000Z`);
        const targetDayOfWeek = recurring.dayOfWeek !== undefined ? recurring.dayOfWeek : 1; // Default: วันจันทร์
        const curDayOfWeek = curDate.getUTCDay();

        if (curDayOfWeek < targetDayOfWeek) return false;

        if (!last) return true;
        const lastDate = new Date(`${last}T00:00:00.000Z`);
        const diffDays = Math.floor((curDate.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
        return diffDays >= 7;
      }

      case 'yearly': {
        const targetMonth = recurring.monthOfYear || 1;
        const targetDay = recurring.dayOfMonth || 1;
        const dueFormatted = `${currentYearStr}-${String(targetMonth).padStart(2, '0')}-${String(targetDay).padStart(2, '0')}`;

        if (currentDateStr < dueFormatted) return false;

        const alreadyProcessedThisYear = last && last.startsWith(currentYearStr);
        return !alreadyProcessedThisYear;
      }

      default:
        return false;
    }
  }

  /**
   * คำนวณวันที่ของรายการธุรกรรมที่สร้างขึ้น
   */
  public static calculateTransactionDate(recurring: RecurringTransaction, currentDateStr: string): string {
    const [currentYearStr, currentMonthStr] = currentDateStr.split('-');
    const currentYear = parseInt(currentYearStr, 10);
    const currentMonth = parseInt(currentMonthStr, 10);

    if (recurring.frequency === 'monthly') {
      const targetDay = recurring.dayOfMonth || 1;
      const daysInCurrentMonth = new Date(currentYear, currentMonth, 0).getDate();
      const effectiveDay = Math.min(targetDay, daysInCurrentMonth);
      return `${currentYearStr}-${String(currentMonth).padStart(2, '0')}-${String(effectiveDay).padStart(2, '0')}`;
    }

    if (recurring.frequency === 'yearly') {
      const targetMonth = recurring.monthOfYear || 1;
      const targetDay = recurring.dayOfMonth || 1;
      return `${currentYearStr}-${String(targetMonth).padStart(2, '0')}-${String(targetDay).padStart(2, '0')}`;
    }

    return currentDateStr;
  }

  /**
   * ประมวลผลรายการประจำทั้งหมดเทียบกับวันที่ปัจจุบัน
   */
  public static processDueRecurring(
    recurringList: RecurringTransaction[],
    currentDateStr: string = new Date().toISOString().slice(0, 10)
  ): RecurringProcessResult {
    const generatedTransactions: CreateTransactionDTO[] = [];
    const updatedRecurringList: RecurringTransaction[] = [];

    for (const rec of recurringList) {
      if (this.isDue(rec, currentDateStr)) {
        const txDate = this.calculateTransactionDate(rec, currentDateStr);
        generatedTransactions.push({
          type: rec.type,
          amount: rec.amount,
          categoryId: rec.categoryId,
          date: txDate,
          description: `${rec.name} [รายการประจำ]`,
        });

        updatedRecurringList.push({
          ...rec,
          lastProcessedDate: txDate,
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
