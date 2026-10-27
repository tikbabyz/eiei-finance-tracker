import { z } from 'zod';
import { TransactionSchema } from './transaction';
import { CategorySchema } from './category';
import { MonthlyBudgetSchema } from './budget';
import { SavingsGoalSchema } from './savingsGoal';

export const BackupDataSchema = z.object({
  version: z.number().int().positive(),
  appName: z.string(),
  exportedAt: z.string(),
  transactions: z.array(TransactionSchema),
  categories: z.array(CategorySchema),
  budgets: z.array(MonthlyBudgetSchema).optional().default([]),
  savingsGoals: z.array(SavingsGoalSchema).optional().default([]),
});

export type BackupData = z.infer<typeof BackupDataSchema>;

