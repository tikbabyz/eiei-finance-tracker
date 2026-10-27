import { z } from 'zod';

export const AllocationPresetSchema = z.enum(['50_30_20', '60_20_20', '40_30_20_10', 'custom']);
export type AllocationPreset = z.infer<typeof AllocationPresetSchema>;

export const SalaryPlanSettingsSchema = z.object({
  baseSalary: z.number().nonnegative('ฐานเงินเดือนต้องไม่ติดลบ').default(30000),
  preset: AllocationPresetSchema.default('50_30_20'),
  needsPercentage: z.number().min(0).max(100).default(50),
  wantsPercentage: z.number().min(0).max(100).default(30),
  savingsPercentage: z.number().min(0).max(100).default(20),
  updatedAt: z.string().optional(),
});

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
  bucketKey: 'needs' | 'wants' | 'savings';
  label: string;
  percentage: number;
  amount: number;
  color: string;
  description: string;
  suggestedCategories: CategorySuggestion[];
}

export interface SalaryAdviceSummary {
  baseSalary: number;
  preset: AllocationPreset;
  presetLabel: string;
  totalExpenseBudget: number; // needs + wants
  totalSavingsBudget: number; // savings
  buckets: BucketAllocation[];
}
