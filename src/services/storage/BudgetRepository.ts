import { z } from 'zod';
import {
  MonthlyBudget,
  MonthlyBudgetSchema,
  SetMonthlyBudgetDTO,
  SetMonthlyBudgetSchema,
  MonthlyBudgetSummary,
  CategoryBudgetStatus,
  BudgetStatusLevel,
  BudgetPacingStatus,
} from '../../types/budget';
import { Transaction } from '../../types/transaction';
import { Category } from '../../types/category';
import { StorageResult } from '../../types/storage';
import { StorageService } from './StorageService';
import { STORAGE_KEYS } from '../../constants/storageKeys';
import {
  getDaysInMonth,
  getTodayDateString,
  isValidCalendarDate,
  isValidMonthString,
  round2,
} from '../../utils/dateUtils';

const MonthlyBudgetListSchema = z.array(MonthlyBudgetSchema);

export class BudgetRepository {
  public static getAll(): MonthlyBudget[] {
    return StorageService.getCollectionSafe(STORAGE_KEYS.BUDGETS, MonthlyBudgetSchema);
  }

  public static getByMonth(month: string): MonthlyBudget | undefined {
    const list = this.getAll();
    return list.find((b) => b.month === month);
  }

  public static setBudget(dto: SetMonthlyBudgetDTO): StorageResult<MonthlyBudget> {
    const validation = SetMonthlyBudgetSchema.safeParse(dto);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลการตั้งงบประมาณไม่ถูกต้อง',
          details: validation.error.issues,
        },
      };
    }

    const data = validation.data;
    const normalizedTotal = round2(data.totalBudget);
    const normalizedCategoryLimits = data.categoryLimits.map((cl) => ({
      categoryId: cl.categoryId,
      limit: round2(cl.limit),
    }));

    const list = this.getAll();
    const index = list.findIndex((b) => b.month === data.month);
    const now = new Date().toISOString();

    let savedBudget: MonthlyBudget;

    if (index >= 0) {
      savedBudget = {
        ...list[index],
        totalBudget: normalizedTotal,
        categoryLimits: normalizedCategoryLimits,
        updatedAt: now,
      };
      list[index] = savedBudget;
    } else {
      savedBudget = {
        id: `budget-${data.month}`,
        month: data.month,
        totalBudget: normalizedTotal,
        categoryLimits: normalizedCategoryLimits,
        createdAt: now,
        updatedAt: now,
      };
      list.push(savedBudget);
    }

    const saveRes = StorageService.setItem(STORAGE_KEYS.BUDGETS, list);
    if (!saveRes.success) {
      return saveRes;
    }

    return { success: true, data: savedBudget };
  }

  public static copyFromMonth(
    sourceMonth: string,
    targetMonth: string
  ): StorageResult<MonthlyBudget> {
    if (!isValidMonthString(sourceMonth) || !isValidMonthString(targetMonth)) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'รูปแบบเดือนต้นทางหรือปลายทางไม่ถูกต้อง (ต้องเป็น YYYY-MM)',
        },
      };
    }

    if (sourceMonth === targetMonth) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'เดือนต้นทางและเดือนปลายทางต้องไม่ซ้ำกัน',
        },
      };
    }

    const source = this.getByMonth(sourceMonth);
    if (!source) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: `ไม่พบงบประมาณของเดือน ${sourceMonth} สำหรับคัดลอก`,
        },
      };
    }

    return this.setBudget({
      month: targetMonth,
      totalBudget: source.totalBudget,
      categoryLimits: source.categoryLimits.map((cl) => ({
        categoryId: cl.categoryId,
        limit: cl.limit,
      })),
    });
  }

  public static delete(month: string): StorageResult<boolean> {
    const list = this.getAll();
    const filtered = list.filter((b) => b.month !== month);
    return StorageService.setItem(STORAGE_KEYS.BUDGETS, filtered);
  }

  public static countByCategoryId(categoryId: string): number {
    const list = this.getAll();
    return list.reduce(
      (count, budget) =>
        count + (budget.categoryLimits.some((cl) => cl.categoryId === categoryId) ? 1 : 0),
      0
    );
  }

  public static saveAll(budgets: MonthlyBudget[]): StorageResult<boolean> {
    const validation = MonthlyBudgetListSchema.safeParse(budgets);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ชุดข้อมูลงบประมาณไม่ถูกต้อง',
          details: validation.error.issues,
        },
      };
    }

    const normalized = validation.data.map((b) => ({
      ...b,
      totalBudget: round2(b.totalBudget),
      categoryLimits: b.categoryLimits.map((cl) => ({
        categoryId: cl.categoryId,
        limit: round2(cl.limit),
      })),
    }));

    return StorageService.setItem(STORAGE_KEYS.BUDGETS, normalized);
  }

  public static bulkSet(budgets: MonthlyBudget[]): StorageResult<boolean> {
    return this.saveAll(budgets);
  }

  /**
   * Calculate budget summary comparing monthly budget against actual expenses,
   * including unbudgeted spending and elapsed-month pacing status.
   */
  public static calculateSummary(
    budget: MonthlyBudget | undefined,
    transactions: Transaction[],
    categories: Category[],
    targetMonth: string,
    referenceDateStr?: string
  ): MonthlyBudgetSummary {
    const totalBudget = budget ? round2(budget.totalBudget) : 0;

    // Filter transactions belonging to this month and type === 'expense'
    const monthExpenses = transactions.filter(
      (tx) => tx.type === 'expense' && tx.date.startsWith(targetMonth)
    );

    const totalSpent = round2(monthExpenses.reduce((sum, tx) => sum + tx.amount, 0));
    const totalRemaining = round2(totalBudget - totalSpent);

    const overallPercentage =
      totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : totalSpent > 0 ? 100 : 0;

    let overallStatus: BudgetStatusLevel = 'safe';
    if (overallPercentage >= 100) {
      overallStatus = 'danger';
    } else if (overallPercentage >= 75) {
      overallStatus = 'warning';
    }

    // Category Map for quick lookup
    const catMap = new Map<string, Category>();
    categories.forEach((c) => catMap.set(c.id, c));

    // Calculate spent per category
    const categorySpentMap = new Map<string, number>();
    monthExpenses.forEach((tx) => {
      categorySpentMap.set(
        tx.categoryId,
        round2((categorySpentMap.get(tx.categoryId) || 0) + tx.amount)
      );
    });

    const budgetedCategoryIds = new Set<string>();
    const categoryStatuses: CategoryBudgetStatus[] = [];

    // 1. Process categories that have specific budget limits defined
    if (budget && budget.categoryLimits) {
      budget.categoryLimits.forEach((catLimit) => {
        budgetedCategoryIds.add(catLimit.categoryId);
        const cat = catMap.get(catLimit.categoryId);
        const limit = round2(catLimit.limit);
        const spent = round2(categorySpentMap.get(catLimit.categoryId) || 0);
        const remaining = round2(limit - spent);
        const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;

        let status: BudgetStatusLevel = 'safe';
        if (pct >= 100) {
          status = 'danger';
        } else if (pct >= 75) {
          status = 'warning';
        }

        categoryStatuses.push({
          categoryId: catLimit.categoryId,
          categoryName: cat?.name || 'ไม่ระบุ',
          color: cat?.color || '#94a3b8',
          icon: cat?.icon || 'MoreHorizontal',
          limit,
          spent,
          remaining,
          percentage: pct,
          status,
        });
      });
    }

    // 2. Sum spending from expense categories without explicit category limits
    let unbudgetedSpent = 0;
    categorySpentMap.forEach((spent, catId) => {
      if (!budgetedCategoryIds.has(catId)) {
        unbudgetedSpent = round2(unbudgetedSpent + spent);
      }
    });

    // 3. Calculate elapsed percentage of the target month (using local time)
    const todayStr =
      referenceDateStr && isValidCalendarDate(referenceDateStr)
        ? referenceDateStr
        : getTodayDateString();
    const currentMonthStr = todayStr.slice(0, 7);

    let elapsedMonthPct = 0;
    if (isValidMonthString(targetMonth)) {
      if (targetMonth < currentMonthStr) {
        elapsedMonthPct = 100;
      } else if (targetMonth > currentMonthStr) {
        elapsedMonthPct = 0;
      } else {
        const year = Number.parseInt(targetMonth.slice(0, 4), 10);
        const monthNum = Number.parseInt(targetMonth.slice(5, 7), 10);
        const todayDay = Number.parseInt(todayStr.slice(8, 10), 10);
        const daysInMonth = getDaysInMonth(year, monthNum);
        elapsedMonthPct =
          daysInMonth > 0
            ? Math.min(100, Math.max(0, Math.round((todayDay / daysInMonth) * 100)))
            : 0;
      }
    }

    // 4. Determine pacing status
    let pacingStatus: BudgetPacingStatus = 'on_track';
    if (totalBudget > 0 && (overallPercentage >= 100 || totalSpent > totalBudget)) {
      pacingStatus = 'over';
    } else if (totalBudget === 0 && totalSpent > 0) {
      pacingStatus = 'over';
    } else if (
      totalBudget > 0 &&
      ((elapsedMonthPct === 0 && totalSpent > 0) || overallPercentage > elapsedMonthPct + 15)
    ) {
      pacingStatus = 'fast';
    }

    return {
      month: targetMonth,
      totalBudget,
      totalSpent,
      totalRemaining,
      overallPercentage,
      overallStatus,
      unbudgetedSpent,
      elapsedMonthPct,
      pacingStatus,
      categories: categoryStatuses,
    };
  }
}
