import { z } from 'zod';
import { TransactionSchema } from './transaction';
import { CategorySchema } from './category';
import { MonthlyBudgetSchema } from './budget';
import { SavingsGoalSchema } from './savingsGoal';
import { DebtItemSchema } from './debt';
import { PlannerJournalStateSchema, PlannerTaskSchema } from './planner';
import { RecurringTransactionSchema } from './recurringTransaction';
import { SalaryPlanSettingsSchema } from './salaryPlan';
import { SensorySettingsSchema } from './sensory';
import { AccountBookSchema } from './book';

export const BackupVersionSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal('1.0'),
  z.literal('2.0'),
]);

export type BackupVersion = z.infer<typeof BackupVersionSchema>;

export const BackupMetadataSchema = z.object({
  appName: z.string().min(1),
  version: BackupVersionSchema,
  schemaVersion: z.string().optional(),
  exportedAt: z.string(),
});

export type BackupMetadata = z.infer<typeof BackupMetadataSchema>;

export const BackupThemeSchema = z.enum(['light', 'dark']);
export const BackupColorThemeSchema = z.enum(['rose', 'matcha', 'lavender', 'sky', 'latte']);
export const BackupLocaleSchema = z.enum(['th', 'en']);

export const BackupDataSchema = z
  .object({
    version: BackupVersionSchema.optional(),
    appName: z.string().min(1).optional(),
    exportedAt: z.string().optional(),
    metadata: BackupMetadataSchema.optional(),
    transactions: z.array(TransactionSchema),
    categories: z.array(CategorySchema),
    books: z.array(AccountBookSchema).optional(),
    budgets: z.array(MonthlyBudgetSchema).optional().default([]),
    savingsGoals: z.array(SavingsGoalSchema).optional().default([]),
    debts: z.array(DebtItemSchema).optional().default([]),
    plannerTasks: z.array(PlannerTaskSchema).optional().default([]),
    plannerJournal: PlannerJournalStateSchema.optional(),
    recurringTransactions: z.array(RecurringTransactionSchema).optional().default([]),
    salaryPlan: SalaryPlanSettingsSchema.optional(),
    sensorySettings: SensorySettingsSchema.optional(),
    theme: BackupThemeSchema.optional(),
    colorTheme: BackupColorThemeSchema.optional(),
    locale: BackupLocaleSchema.optional(),
  })
  .refine(
    (data) =>
      Boolean(
        data.metadata ||
          (data.version !== undefined && data.appName !== undefined && data.exportedAt !== undefined)
      ),
    {
      message: 'ข้อมูลไฟล์สำรองต้องมี metadata หรือ version/appName/exportedAt',
    }
  );

export type BackupData = z.infer<typeof BackupDataSchema>;
export type BackupDataInput = z.input<typeof BackupDataSchema>;

export interface BackupDataV2 extends BackupData {
  version: '2.0';
  appName: string;
  exportedAt: string;
  metadata: {
    appName: string;
    version: '2.0';
    schemaVersion: string;
    exportedAt: string;
  };
}

export interface RestoreSummary {
  categories: number;
  books: number;
  transactions: number;
  budgets: number;
  savingsGoals: number;
  debts: number;
  plannerTasks: number;
  hasPlannerJournal: boolean;
  recurringTransactions: number;
  hasSalaryPlan: boolean;
  hasSensorySettings: boolean;
  hasTheme: boolean;
  hasColorTheme: boolean;
  hasLocale: boolean;
}
