import { z } from 'zod';
import { isValidMonthString } from '../utils/dateUtils';

const MonthStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}$/, 'รูปแบบเดือนต้องเป็น YYYY-MM')
  .refine(isValidMonthString, 'เดือนต้องอยู่ระหว่าง 01 ถึง 12');

export const CategoryBudgetLimitSchema = z.object({
  categoryId: z.string().min(1),
  limit: z.number().positive('จำนวนงบประมาณต้องมากกว่า 0').max(999999999.99),
});

export type CategoryBudgetLimit = z.infer<typeof CategoryBudgetLimitSchema>;

export const MonthlyBudgetSchema = z.object({
  id: z.string().min(1), // e.g. "budget-2026-10"
  month: MonthStringSchema,
  totalBudget: z.number().nonnegative('งบประมาณรวมต้องไม่ติดลบ').max(999999999.99),
  categoryLimits: z.array(CategoryBudgetLimitSchema).default([]),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type MonthlyBudget = z.infer<typeof MonthlyBudgetSchema>;

export const SetMonthlyBudgetSchema = z.object({
  month: MonthStringSchema,
  totalBudget: z.number().nonnegative('งบประมาณรวมต้องไม่ติดลบ').max(999999999.99),
  categoryLimits: z.array(CategoryBudgetLimitSchema).default([]),
});

export type SetMonthlyBudgetDTO = z.input<typeof SetMonthlyBudgetSchema>;

export type BudgetStatusLevel = 'safe' | 'warning' | 'danger';
export type BudgetPacingStatus = 'on_track' | 'fast' | 'over';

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
  unbudgetedSpent: number;
  elapsedMonthPct: number;
  pacingStatus: BudgetPacingStatus;
  categories: CategoryBudgetStatus[];
}

export type BudgetSummary = MonthlyBudgetSummary;
