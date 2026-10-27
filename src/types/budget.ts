import { z } from 'zod';

export const CategoryBudgetLimitSchema = z.object({
  categoryId: z.string().min(1),
  limit: z.number().positive('จำนวนงบประมาณต้องมากกว่า 0'),
});

export type CategoryBudgetLimit = z.infer<typeof CategoryBudgetLimitSchema>;

export const MonthlyBudgetSchema = z.object({
  id: z.string(), // e.g. "budget-2026-10"
  month: z.string().regex(/^\d{4}-\d{2}$/, 'รูปแบบเดือนต้องเป็น YYYY-MM'),
  totalBudget: z.number().nonnegative('งบประมาณรวมต้องไม่ติดลบ'),
  categoryLimits: z.array(CategoryBudgetLimitSchema).default([]),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type MonthlyBudget = z.infer<typeof MonthlyBudgetSchema>;

export const SetMonthlyBudgetSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
  totalBudget: z.number().nonnegative(),
  categoryLimits: z.array(CategoryBudgetLimitSchema).default([]),
});

export type SetMonthlyBudgetDTO = z.input<typeof SetMonthlyBudgetSchema>;

export type BudgetStatusLevel = 'safe' | 'warning' | 'danger';

export interface CategoryBudgetStatus {
  categoryId: string;
  categoryName: string;
  color: string;
  icon: string;
  limit: number;
  spent: number;
  remaining: number;
  percentage: number;
  status: BudgetStatusLevel;
}

export interface MonthlyBudgetSummary {
  month: string;
  totalBudget: number;
  totalSpent: number;
  totalRemaining: number;
  overallPercentage: number;
  overallStatus: BudgetStatusLevel;
  categories: CategoryBudgetStatus[];
}
