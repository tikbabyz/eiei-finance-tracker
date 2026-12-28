import { Transaction } from '../../types/transaction';
import { Category } from '../../types/category';
import {
  FinancialSummary,
  CategoryBreakdownItem,
  MonthlyCashflowPoint,
  TransactionFilter,
} from '../../types/analytics';
import {
  formatLocalDate,
  formatThaiDateAD,
  formatThaiMonthAD,
  getCurrentMonthString,
  getDaysInMonth,
  getTodayDateString,
  isValidMonthString,
  round2,
  stepMonth,
} from '../../utils/dateUtils';

export class AnalyticsEngine {
  /**
   * ปัดเศษทศนิยม 2 ตำแหน่งอย่างแม่นยำ ป้องกันปัญหา IEEE 754 Floating Point และ negative bias
   */
  public static round2(value: number): number {
    return round2(value);
  }

  /**
   * ฟอร์แมตเดือน YYYY-MM เป็นชื่อเดือนภาษาไทยแบบเต็มใน ค.ศ. เช่น "ธันวาคม 2026"
   */
  public static formatMonthLabel(monthStr: string): string {
    return formatThaiMonthAD(monthStr);
  }

  /**
   * ฟอร์แมตเดือน YYYY-MM เป็นชื่อเดือนภาษาไทยแบบย่อใน ค.ศ. เช่น "ธ.ค. 2026"
   */
  public static formatShortMonthLabel(monthStr: string): string {
    if (!isValidMonthString(monthStr)) {
      return monthStr;
    }
    return formatThaiDateAD(`${monthStr}-01`).replace(/^\d+\s+/, '');
  }

  /**
   * คำนวณสรุปยอดเงินภาพรวม (Single-Pass Reduction O(n))
   */
  public static calculateSummary(transactions: Transaction[]): FinancialSummary {
    let totalIncome = 0;
    let totalExpense = 0;
    let incomeCount = 0;
    let expenseCount = 0;

    for (let i = 0; i < transactions.length; i++) {
      const t = transactions[i];
      if (t.transferKind === 'book_transfer') continue;
      if (t.type === 'income') {
        totalIncome += t.amount;
        incomeCount++;
      } else if (t.type === 'expense') {
        totalExpense += t.amount;
        expenseCount++;
      }
    }

    const roundedIncome = round2(totalIncome);
    const roundedExpense = round2(totalExpense);
    const netBalance = round2(roundedIncome - roundedExpense);

    return {
      totalIncome: roundedIncome,
      totalExpense: roundedExpense,
      netBalance,
      transactionCount: incomeCount + expenseCount,
      incomeCount,
      expenseCount,
    };
  }

  /**
   * รวมยอดและคำนวณสัดส่วนตามหมวดหมู่ (สำหรับ Donut Chart และตารางสรุปใน Excel)
   * รวมรายการที่ categoryId ไม่อยู่ใน categories ปัจจุบันเข้าเป็นรายการ 'unknown' เดียวกัน
   */
  public static calculateCategoryBreakdown(
    transactions: Transaction[],
    categories: Category[],
    targetType: 'expense' | 'income' = 'expense'
  ): CategoryBreakdownItem[] {
    const categoryMap = new Map<string, Category>();
    for (let i = 0; i < categories.length; i++) {
      categoryMap.set(categories[i].id, categories[i]);
    }

    const amountMap = new Map<string, { total: number; count: number }>();
    let overallTypeTotal = 0;

    for (let i = 0; i < transactions.length; i++) {
      const t = transactions[i];
      if (t.transferKind === 'book_transfer') continue;
      if (t.type === targetType) {
        overallTypeTotal += t.amount;
        const resolvedId = categoryMap.has(t.categoryId) ? t.categoryId : 'unknown';
        const current = amountMap.get(resolvedId) || { total: 0, count: 0 };
        current.total += t.amount;
        current.count += 1;
        amountMap.set(resolvedId, current);
      }
    }

    overallTypeTotal = round2(overallTypeTotal);

    const items: CategoryBreakdownItem[] = [];

    amountMap.forEach((stat, catId) => {
      const cat = catId === 'unknown' ? undefined : categoryMap.get(catId);
      const roundedAmount = round2(stat.total);
      const percentage = overallTypeTotal > 0 ? round2((roundedAmount / overallTypeTotal) * 100) : 0;

      items.push({
        categoryId: catId,
        categoryName: cat ? cat.name : 'หมวดหมู่อื่นๆ',
        categoryType: targetType,
        color: cat ? cat.color : '#9CA3AF',
        icon: cat ? cat.icon : 'MoreHorizontal',
        totalAmount: roundedAmount,
        percentage,
        transactionCount: stat.count,
      });
    });

    // เรียงลำดับจากยอดเงินมากไปน้อย
    return items.sort((a, b) => b.totalAmount - a.totalAmount);
  }

  /**
   * สร้างอนุกรมกระแสเงินสดรายเดือนย้อนหลังเรียงตามลำดับเวลา (Chronological)
   * savingsRate คืออัตราการออมจริง (สามารถติดลบได้เมื่อรายจ่ายมากกว่ารายรับ และเป็น 0 เมื่อรายรับเป็น 0)
   */
  public static calculateMonthlyCashflowSeries(
    transactions: Transaction[],
    monthsCount = 6,
    referenceMonth?: string
  ): MonthlyCashflowPoint[] {
    if (!Number.isFinite(monthsCount) || Math.trunc(monthsCount) <= 0) {
      return [];
    }

    const count = Math.min(120, Math.trunc(monthsCount));
    const endMonth =
      referenceMonth && isValidMonthString(referenceMonth)
        ? referenceMonth
        : getCurrentMonthString();

    const months: string[] = [];
    const totalsByMonth = new Map<string, { income: number; expense: number }>();

    for (let offset = -(count - 1); offset <= 0; offset++) {
      const month = stepMonth(endMonth, offset);
      months.push(month);
      totalsByMonth.set(month, { income: 0, expense: 0 });
    }

    for (let i = 0; i < transactions.length; i++) {
      const tx = transactions[i];
      if (tx.transferKind === 'book_transfer') continue;
      if (!tx.date || tx.date.length < 7) continue;
      const txMonth = tx.date.slice(0, 7);
      const bucket = totalsByMonth.get(txMonth);
      if (!bucket) continue;

      if (tx.type === 'income') {
        bucket.income += tx.amount;
      } else if (tx.type === 'expense') {
        bucket.expense += tx.amount;
      }
    }

    return months.map((month) => {
      const bucket = totalsByMonth.get(month) ?? { income: 0, expense: 0 };
      const income = round2(bucket.income);
      const expense = round2(bucket.expense);
      const net = round2(income - expense);
      const savingsRate = income > 0 ? round2((net / income) * 100) : 0;

      return {
        month,
        label: this.formatShortMonthLabel(month),
        income,
        expense,
        net,
        savingsRate,
      };
    });
  }

  /**
   * คำนวณช่วงวันที่เริ่มต้นและสิ้นสุดของ Filter Period โดยใช้เวลาท้องถิ่น (ป้องกัน UTC+7 shift)
   */
  public static getDateRangeForPeriod(
    period: TransactionFilter['period'],
    customStart?: string,
    customEnd?: string,
    referenceDate: Date = new Date()
  ): { start?: string; end?: string } {
    const ref = new Date(referenceDate.getTime());

    switch (period) {
      case 'today': {
        const todayStr = getTodayDateString(ref);
        return { start: todayStr, end: todayStr };
      }
      case 'this_week': {
        // หาวันจันทร์ถึงวันอาทิตย์ของสัปดาห์นี้ (จันทร์ = วันเริ่มต้นสัปดาห์)
        const day = ref.getDay(); // 0 = Sunday
        const diffToMonday = day === 0 ? -6 : 1 - day;
        const monday = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() + diffToMonday);
        const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
        return { start: formatLocalDate(monday), end: formatLocalDate(sunday) };
      }
      case 'this_month': {
        const year = ref.getFullYear();
        const month1Based = ref.getMonth() + 1;
        const lastDay = getDaysInMonth(year, month1Based);
        const start = new Date(year, month1Based - 1, 1);
        const end = new Date(year, month1Based - 1, lastDay);
        return { start: formatLocalDate(start), end: formatLocalDate(end) };
      }
      case 'this_year': {
        const year = ref.getFullYear();
        const start = new Date(year, 0, 1);
        const end = new Date(year, 11, 31);
        return { start: formatLocalDate(start), end: formatLocalDate(end) };
      }
      case 'custom':
        return { start: customStart, end: customEnd };
      case 'all':
      default:
        return {};
    }
  }

  /**
   * กรองรายการธุรกรรมตามเงื่อนไข TransactionFilter
   * รองรับการค้นหาจำนวนเงินทั้งแบบมีลูกน้ำ ("1,500", "1,500.50") และแบบดิบ ("1500", "1500.50")
   */
  public static filterTransactions(
    transactions: Transaction[],
    filter: TransactionFilter,
    categories: Category[] = []
  ): Transaction[] {
    const { start, end } = this.getDateRangeForPeriod(
      filter.period,
      filter.startDate,
      filter.endDate
    );
    const catMap = new Map<string, string>();
    for (let i = 0; i < categories.length; i++) {
      catMap.set(categories[i].id, categories[i].name.toLowerCase());
    }

    const query = (filter.searchQuery || '').trim().toLowerCase();
    const hasComma = query.includes(',');
    const normalizedNumericQuery = query.replace(/,/g, '');
    const hasNumericSearch = normalizedNumericQuery.length > 0 && /\d/.test(normalizedNumericQuery);

    return transactions.filter((t) => {
      // 1. กรองประเภทธุรกรรม
      if (filter.type && filter.type !== 'all' && t.type !== filter.type) {
        return false;
      }

      // 2. กรองหมวดหมู่
      if (filter.categoryId && filter.categoryId !== 'all' && t.categoryId !== filter.categoryId) {
        return false;
      }

      // 3. กรองช่วงวันที่ (Inclusive)
      if (start && t.date < start) {
        return false;
      }
      if (end && t.date > end) {
        return false;
      }

      // 4. ค้นหาข้อความและจำนวนเงิน
      if (query.length > 0) {
        const descMatch = (t.description || '').toLowerCase().includes(query);
        const catName = catMap.get(t.categoryId) || '';
        const catMatch = catName.includes(query);

        let amountMatch = false;
        if (hasNumericSearch) {
          const roundedAmount = round2(t.amount);
          const formattedAmount = this.formatCurrency(roundedAmount);
          if (hasComma) {
            // เมื่อผู้ใช้พิมพ์ลูกน้ำ เช่น "1,500" ให้เทียบกับรูปแบบที่คั่นหลักพันตรงตัวเพื่อไม่ให้ชนกับ "15,000"
            amountMatch = formattedAmount.includes(query);
          } else {
            const rawAmount = roundedAmount.toString();
            const fixedAmount = roundedAmount.toFixed(2);
            amountMatch =
              formattedAmount.includes(query) ||
              fixedAmount.includes(query) ||
              rawAmount.includes(query);
          }
        }

        if (!descMatch && !catMatch && !amountMatch) {
          return false;
        }
      }

      return true;
    });
  }

  /**
   * ฟอร์แมตตัวเลขเป็นสตริงสกุลเงินบาท เช่น 1,234.56
   */
  public static formatCurrency(amount: number): string {
    return new Intl.NumberFormat('th-TH', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(round2(amount));
  }
}
