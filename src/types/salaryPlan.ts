import { z } from 'zod';
import { CategoryBucket } from './category';
import { round2 } from '../utils/dateUtils';

export const AllocationPresetSchema = z.enum(['50_30_20', '60_20_20', '40_30_20_10', 'custom']);
export type AllocationPreset = z.infer<typeof AllocationPresetSchema>;

export const SalaryPlanSettingsSchema = z
  .object({
    baseSalary: z.number().nonnegative('ฐานเงินเดือนต้องไม่ติดลบ').max(999999999.99).default(30000),
    preset: AllocationPresetSchema.default('50_30_20'),
    needsPercentage: z.number().min(0).max(100).default(50),
    debtPercentage: z.number().min(0).max(100).default(0),
    wantsPercentage: z.number().min(0).max(100).default(30),
    savingsPercentage: z.number().min(0).max(100).default(20),
    updatedAt: z.string().optional(),
  })
  .refine(
    (data) =>
      round2(
        data.needsPercentage + data.debtPercentage + data.wantsPercentage + data.savingsPercentage
      ) === 100,
    {
      message: 'ผลรวมสัดส่วนทั้งหมด (จำเป็น + หนี้สิน + ส่วนตัว + ออม) ต้องเท่ากับ 100%',
      path: ['savingsPercentage'],
    }
  );

export type SalaryPlanSettings = z.infer<typeof SalaryPlanSettingsSchema>;
export type SalaryPlanSettingsInput = z.input<typeof SalaryPlanSettingsSchema>;

export interface CategorySuggestion {
  categoryId: string;
  categoryName: string;
  icon: string;
  color: string;
  suggestedLimit: number;
}

export interface BucketAllocation {
  bucketKey: CategoryBucket; // 'needs' | 'debt' | 'wants' | 'savings'
  label: string;
  percentage: number;
  amount: number;
  color: string;
  description: string;
  suggestedCategories: CategorySuggestion[];
  actualAmount?: number;
  actualPercentage?: number;
  varianceAmount?: number; // actualAmount - amount (positive means overspent for expense buckets)
  variancePercentage?: number; // actualPercentage - percentage
}

export interface SalaryAdviceResult {
  baseSalary: number;
  preset: AllocationPreset;
  presetLabel: string;
  totalExpenseBudget: number; // needs + debt + wants
  totalDebtBudget?: number; // debt bucket
  totalSavingsBudget: number; // savings
  buckets: BucketAllocation[];
  actualTotalExpense?: number;
  actualSavings?: number;
  actualSavingsRate?: number;
  unallocatedAmount?: number;
}

export type SalaryAdviceSummary = SalaryAdviceResult;
