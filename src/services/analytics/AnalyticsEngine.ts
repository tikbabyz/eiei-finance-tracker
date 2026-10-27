import { Transaction } from '../../types/transaction';
import { Category } from '../../types/category';
import { FinancialSummary, CategoryBreakdownItem, TransactionFilter } from '../../types/analytics';

export class AnalyticsEngine {
  /**
   * ปัดเศษทศนิยม 2 ตำแหน่งอย่างแม่นยำ ป้องกันปัญหา IEEE 754 Floating Point
   */
  public static round2(value: number): number {
    return Math.round((value + Number.EPSILON) * 100) / 100;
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
      if (t.type === 'income') {
        totalIncome += t.amount;
        incomeCount++;
      } else if (t.type === 'expense') {
        totalExpense += t.amount;
        expenseCount++;
      }
    }

    const roundedIncome = this.round2(totalIncome);
    const roundedExpense = this.round2(totalExpense);
    const netBalance = this.round2(roundedIncome - roundedExpense);

    return {
      totalIncome: roundedIncome,
      totalExpense: roundedExpense,
      netBalance,
      transactionCount: transactions.length,
      incomeCount,
      expenseCount,
    };
  }

  /**
   * รวมยอดและคำนวณสัดส่วนตามหมวดหมู่ (สำหรับ Donut Chart และตารางสรุปใน Excel)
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

    // เก็บผลรวมยอดเงินและจำนวนรายการแยกตาม categoryId
    const amountMap = new Map<string, { total: number; count: number }>();
    let overallTypeTotal = 0;

    for (let i = 0; i < transactions.length; i++) {
      const t = transactions[i];
      if (t.type === targetType) {
        overallTypeTotal += t.amount;
        const current = amountMap.get(t.categoryId) || { total: 0, count: 0 };
        current.total += t.amount;
        current.count += 1;
        amountMap.set(t.categoryId, current);
      }
    }

    overallTypeTotal = this.round2(overallTypeTotal);

    const items: CategoryBreakdownItem[] = [];

    amountMap.forEach((stat, catId) => {
      const cat = categoryMap.get(catId);
      const roundedAmount = this.round2(stat.total);
      const percentage = overallTypeTotal > 0 ? this.round2((roundedAmount / overallTypeTotal) * 100) : 0;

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
   * คำนวณช่วงวันที่เริ่มต้นและสิ้นสุดของ Filter Period
   */
  public static getDateRangeForPeriod(period: TransactionFilter['period'], customStart?: string, customEnd?: string): { start?: string; end?: string } {
    const today = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    const toYMD = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    switch (period) {
      case 'today': {
        const todayStr = toYMD(today);
        return { start: todayStr, end: todayStr };
      }
      case 'this_week': {
        // หาวันจันทร์ของสัปดาห์นี้
        const day = today.getDay(); // 0 is Sunday
        const diffToMonday = today.getDate() - day + (day === 0 ? -6 : 1);
        const monday = new Date(today.setDate(diffToMonday));
        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);
        return { start: toYMD(monday), end: toYMD(sunday) };
      }
      case 'this_month': {
        const start = new Date(today.getFullYear(), today.getMonth(), 1);
        const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
        return { start: toYMD(start), end: toYMD(end) };
      }
      case 'this_year': {
        const start = new Date(today.getFullYear(), 0, 1);
        const end = new Date(today.getFullYear(), 11, 31);
        return { start: toYMD(start), end: toYMD(end) };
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
   */
  public static filterTransactions(
    transactions: Transaction[],
    filter: TransactionFilter,
    categories: Category[] = []
  ): Transaction[] {
    const { start, end } = this.getDateRangeForPeriod(filter.period, filter.startDate, filter.endDate);
    const catMap = new Map<string, string>();
    for (let i = 0; i < categories.length; i++) {
      catMap.set(categories[i].id, categories[i].name.toLowerCase());
    }

    const query = (filter.searchQuery || '').trim().toLowerCase();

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

      // 4. ค้นหาข้อความ
      if (query.length > 0) {
        const descMatch = (t.description || '').toLowerCase().includes(query);
        const catName = catMap.get(t.categoryId) || '';
        const catMatch = catName.includes(query);
        const amountMatch = t.amount.toString().includes(query);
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
    }).format(amount);
  }
}
