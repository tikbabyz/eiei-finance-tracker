import { MonthlyBudget, SetMonthlyBudgetDTO, SetMonthlyBudgetSchema, MonthlyBudgetSummary, CategoryBudgetStatus, BudgetStatusLevel } from '../../types/budget';
import { Transaction } from '../../types/transaction';
import { Category } from '../../types/category';
import { StorageResult } from '../../types/storage';
import { StorageService } from './StorageService';
import { STORAGE_KEYS } from '../../constants/storageKeys';

export class BudgetRepository {
  public static getAll(): MonthlyBudget[] {
    const data = StorageService.getItem<MonthlyBudget[]>(STORAGE_KEYS.BUDGETS);
    return Array.isArray(data) ? data : [];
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
    const list = this.getAll();
    const index = list.findIndex((b) => b.month === data.month);
    const now = new Date().toISOString();

    let savedBudget: MonthlyBudget;

    if (index >= 0) {
      savedBudget = {
        ...list[index],
        totalBudget: data.totalBudget,
        categoryLimits: data.categoryLimits,
        updatedAt: now,
      };
      list[index] = savedBudget;
    } else {
      savedBudget = {
        id: `budget-${data.month}`,
        month: data.month,
        totalBudget: data.totalBudget,
        categoryLimits: data.categoryLimits,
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

  public static delete(month: string): StorageResult<boolean> {
    const list = this.getAll();
    const filtered = list.filter((b) => b.month !== month);
    return StorageService.setItem(STORAGE_KEYS.BUDGETS, filtered);
  }

  public static saveAll(budgets: MonthlyBudget[]): StorageResult<boolean> {
    return StorageService.setItem(STORAGE_KEYS.BUDGETS, budgets);
  }

  /**
   * Calculate budget summary comparing monthly budget against actual expenses
   */
  public static calculateSummary(
    budget: MonthlyBudget | undefined,
    transactions: Transaction[],
    categories: Category[],
    targetMonth: string
  ): MonthlyBudgetSummary {
    const totalBudget = budget ? budget.totalBudget : 0;

    // Filter transactions belonging to this month and type === 'expense'
    const monthExpenses = transactions.filter(
      (tx) => tx.type === 'expense' && tx.date.startsWith(targetMonth)
    );

    const totalSpent = monthExpenses.reduce((sum, tx) => sum + tx.amount, 0);
    const totalRemaining = totalBudget - totalSpent;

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
      categorySpentMap.set(tx.categoryId, (categorySpentMap.get(tx.categoryId) || 0) + tx.amount);
    });

    const categoryStatuses: CategoryBudgetStatus[] = [];

    // 1. Process categories that have specific budget limits defined
    if (budget && budget.categoryLimits) {
      budget.categoryLimits.forEach((catLimit) => {
        const cat = catMap.get(catLimit.categoryId);
        const spent = categorySpentMap.get(catLimit.categoryId) || 0;
        const remaining = catLimit.limit - spent;
        const pct = catLimit.limit > 0 ? Math.round((spent / catLimit.limit) * 100) : 0;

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
          icon: cat?.icon || '📁',
          limit: catLimit.limit,
          spent,
          remaining,
          percentage: pct,
          status,
        });
      });
    }

    return {
      month: targetMonth,
      totalBudget,
      totalSpent,
      totalRemaining,
      overallPercentage,
      overallStatus,
      categories: categoryStatuses,
    };
  }
}
