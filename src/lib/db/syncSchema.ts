import { z } from 'zod';
import {
  DebtDrawdownRecordSchema,
  DebtMonthlyScheduleItemSchema,
  DebtPaymentModeSchema,
  DebtPaymentRecordSchema,
  type DebtMonthlyScheduleItem,
  type DebtPaymentMode,
} from '../../types/debt';
import {
  DEFAULT_PLANNER_JOURNAL_STATE,
  PlacedStickerSchema,
  PlannerJournalStateSchema,
  type PlacedSticker,
  type PlannerJournalState,
} from '../../types/planner';
import { AccountBookSchema, type AccountBook } from '../../types/book';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  NotificationSettingsSchema,
  type NotificationSettings,
} from '../../types/notification';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_REGEX = /^\d{4}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export const SyncTransactionTypeSchema = z.enum(['income', 'expense']);
export type SyncTransactionType = z.infer<typeof SyncTransactionTypeSchema>;

export const SyncCategoryBucketSchema = z.enum(['needs', 'wants', 'savings', 'debt']);
export type SyncCategoryBucket = z.infer<typeof SyncCategoryBucketSchema>;

export const SyncCategorySchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().min(1).max(100),
  type: SyncTransactionTypeSchema,
  color: z.string().min(1).max(50),
  icon: z.string().min(1).max(60),
  bucket: SyncCategoryBucketSchema.optional(),
  isSystem: z.boolean(),
  createdAt: z.string().min(1),
});
export type SyncCategory = z.infer<typeof SyncCategorySchema>;

export const SyncTransferKindSchema = z.enum([
  'book_transfer',
  'savings_deposit',
  'savings_withdraw',
]);
export type SyncTransferKind = z.infer<typeof SyncTransferKindSchema>;

export const SyncTransactionSchema = z.object({
  id: z.string().min(1).max(128),
  type: SyncTransactionTypeSchema,
  amount: z.number().finite().positive().max(999999999.99),
  date: z.string().regex(DATE_REGEX, 'Date must be in YYYY-MM-DD format'),
  categoryId: z.string().min(1).max(128),
  description: z.string().max(255).default(''),
  bookId: z.string().min(1).max(128).optional(),
  transferGroupId: z.string().min(1).max(128).optional(),
  transferKind: SyncTransferKindSchema.optional(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});
export type SyncTransaction = z.infer<typeof SyncTransactionSchema>;

export const SyncAccountBookSchema = AccountBookSchema;
export type SyncAccountBook = AccountBook;
export const SyncAccountBooksListSchema = z.array(SyncAccountBookSchema);

export const SyncCategoryBudgetLimitSchema = z.object({
  categoryId: z.string().min(1).max(128),
  limit: z.number().finite().positive().max(999999999.99),
});
export type SyncCategoryBudgetLimit = z.infer<typeof SyncCategoryBudgetLimitSchema>;

export const SyncBudgetSchema = z.object({
  id: z.string().min(1).max(128),
  month: z.string().regex(MONTH_REGEX, 'Month must be in YYYY-MM format'),
  totalBudget: z.number().finite().nonnegative().max(999999999.99),
  categoryLimits: z.array(SyncCategoryBudgetLimitSchema).default([]),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});
export type SyncBudget = z.infer<typeof SyncBudgetSchema>;

export const SyncSavingsGoalSchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().min(1).max(100),
  targetAmount: z.number().finite().positive().max(999999999.99),
  currentAmount: z.number().finite().nonnegative().max(999999999.99),
  deadline: z.string().regex(DATE_REGEX, 'Deadline must be in YYYY-MM-DD format').optional(),
  color: z.string().min(1).max(50),
  icon: z.string().min(1).max(60),
  notes: z.string().max(500).default(''),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});
export type SyncSavingsGoal = z.infer<typeof SyncSavingsGoalSchema>;

export const SyncDebtTypeSchema = z.enum([
  'cash_card',
  'bnpl',
  'installment_0',
  'credit_card',
  'personal_loan',
  'auto_loan',
  'mortgage',
  'student_loan',
  'other',
]);
export type SyncDebtType = z.infer<typeof SyncDebtTypeSchema>;

export const SyncDebtPaymentModeSchema = DebtPaymentModeSchema;
export type SyncDebtPaymentMode = DebtPaymentMode;

export const SyncDebtMonthlyScheduleItemSchema = DebtMonthlyScheduleItemSchema;
export type SyncDebtMonthlyScheduleItem = DebtMonthlyScheduleItem;

export const SyncDebtSchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().min(1).max(100),
  debtType: SyncDebtTypeSchema,
  provider: z.string().trim().max(60).optional(),
  paymentMode: SyncDebtPaymentModeSchema.default('fixed'),
  monthlySchedule: z.array(SyncDebtMonthlyScheduleItemSchema).default([]),
  totalAmount: z.number().finite().positive().max(999999999.99),
  remainingBalance: z.number().finite().nonnegative().max(999999999.99),
  interestRateAPR: z.number().finite().min(0).max(100),
  monthlyPayment: z.number().finite().nonnegative().max(999999999.99),
  dueDayOfMonth: z.number().int().min(1).max(31),
  remainingMonths: z.number().int().min(0).max(1200).optional(),
  totalMonths: z.number().int().min(1).max(1200).optional(),
  isZeroPercent: z.boolean(),
  isActive: z.boolean(),
  notes: z.string().max(500).optional(),
  creditLimit: z.number().finite().min(0).max(999999999.99).optional(),
  statementDay: z.number().int().min(1).max(31).optional(),
  minPaymentPct: z.number().finite().min(0).max(100).optional(),
  minPaymentFloor: z.number().finite().min(0).max(999999999.99).optional(),
  lastPaymentDate: z
    .string()
    .regex(DATE_REGEX, 'lastPaymentDate must be in YYYY-MM-DD format')
    .optional(),
  paymentHistory: z.array(DebtPaymentRecordSchema).default([]),
  drawdownHistory: z.array(DebtDrawdownRecordSchema).default([]),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});
export type SyncDebt = z.infer<typeof SyncDebtSchema>;

export const SyncLifeCategorySchema = z.enum([
  'work',
  'personal',
  'health',
  'errand',
  'finance',
  'family',
  'other',
]);
export type SyncLifeCategory = z.infer<typeof SyncLifeCategorySchema>;

export const SyncTaskPrioritySchema = z.enum(['high', 'medium', 'low']);
export type SyncTaskPriority = z.infer<typeof SyncTaskPrioritySchema>;

export const SyncPlannerTaskSchema = z.object({
  id: z.string().min(1).max(128),
  title: z.string().min(1).max(160),
  date: z.string().regex(DATE_REGEX, 'Date must be in YYYY-MM-DD format'),
  time: z.string().regex(TIME_REGEX, 'Time must be in HH:MM format').optional(),
  lifeCategory: SyncLifeCategorySchema,
  priority: SyncTaskPrioritySchema,
  isCompleted: z.boolean(),
  flowType: SyncTransactionTypeSchema.optional(),
  estimatedCost: z.number().finite().nonnegative().max(999999999.99).optional(),
  linkedCategoryId: z.string().min(1).max(128).optional(),
  linkedTransactionId: z.string().min(1).max(128).optional(),
  notes: z.string().max(500).optional(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});
export type SyncPlannerTask = z.infer<typeof SyncPlannerTaskSchema>;

export const SyncRecurringFrequencySchema = z.enum(['daily', 'weekly', 'monthly', 'yearly']);
export type SyncRecurringFrequency = z.infer<typeof SyncRecurringFrequencySchema>;

export const SyncRecurringTransactionSchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().min(1).max(120),
  type: SyncTransactionTypeSchema,
  amount: z.number().finite().positive().max(999999999.99),
  categoryId: z.string().min(1).max(128),
  frequency: SyncRecurringFrequencySchema,
  dayOfMonth: z.number().int().min(1).max(31).optional(),
  dayOfWeek: z.number().int().min(0).max(6).optional(),
  monthOfYear: z.number().int().min(1).max(12).optional(),
  startDate: z.string().regex(DATE_REGEX, 'startDate must be in YYYY-MM-DD format'),
  endDate: z.string().regex(DATE_REGEX, 'endDate must be in YYYY-MM-DD format').optional(),
  lastProcessedDate: z
    .string()
    .regex(DATE_REGEX, 'lastProcessedDate must be in YYYY-MM-DD format')
    .optional(),
  isActive: z.boolean(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});
export type SyncRecurringTransaction = z.infer<typeof SyncRecurringTransactionSchema>;

export const SyncAllocationPresetSchema = z.enum([
  '50_30_20',
  '60_20_20',
  '40_30_20_10',
  'custom',
]);
export type SyncAllocationPreset = z.infer<typeof SyncAllocationPresetSchema>;

export const SyncSalaryPlanSchema = z
  .object({
    baseSalary: z.number().finite().nonnegative().max(999999999.99),
    preset: SyncAllocationPresetSchema,
    needsPercentage: z.number().finite().min(0).max(100),
    debtPercentage: z.number().finite().min(0).max(100).default(0),
    wantsPercentage: z.number().finite().min(0).max(100),
    savingsPercentage: z.number().finite().min(0).max(100),
    updatedAt: z.string().optional(),
  })
  .refine(
    (plan) => {
      const total =
        plan.needsPercentage +
        plan.debtPercentage +
        plan.wantsPercentage +
        plan.savingsPercentage;
      return Math.abs(total - 100) <= 0.01;
    },
    { message: 'Salary allocation percentages must sum to 100%' }
  );
export type SyncSalaryPlan = z.infer<typeof SyncSalaryPlanSchema>;

export const SyncSensorySettingsSchema = z.object({
  soundEnabled: z.boolean(),
  hapticEnabled: z.boolean(),
  tiltEnabled: z.boolean(),
  volume: z.number().finite().min(0).max(1),
});
export type SyncSensorySettings = z.infer<typeof SyncSensorySettingsSchema>;

export const SyncThemeSchema = z.enum(['light', 'dark']);
export type SyncTheme = z.infer<typeof SyncThemeSchema>;

export const SyncColorThemeSchema = z.enum(['rose', 'matcha', 'lavender', 'sky', 'latte']);
export type SyncColorTheme = z.infer<typeof SyncColorThemeSchema>;

export const SyncLocaleSchema = z.enum(['th', 'en']);
export type SyncLocale = z.infer<typeof SyncLocaleSchema>;

export const SyncPlacedStickerSchema = PlacedStickerSchema;
export type SyncPlacedSticker = PlacedSticker;

export const SyncPlannerJournalSchema = PlannerJournalStateSchema;
export type SyncPlannerJournal = PlannerJournalState;

export const SyncNotificationSettingsSchema = NotificationSettingsSchema;
export type SyncNotificationSettings = NotificationSettings;

export const WorkspaceSnapshotSchema = z.object({
  categories: z.array(SyncCategorySchema),
  books: SyncAccountBooksListSchema.optional(),
  transactions: z.array(SyncTransactionSchema),
  budgets: z.array(SyncBudgetSchema),
  savingsGoals: z.array(SyncSavingsGoalSchema),
  debts: z.array(SyncDebtSchema),
  plannerTasks: z.array(SyncPlannerTaskSchema),
  plannerJournal: SyncPlannerJournalSchema.optional(),
  recurringTransactions: z.array(SyncRecurringTransactionSchema),
  salaryPlan: SyncSalaryPlanSchema,
  sensorySettings: SyncSensorySettingsSchema,
  notificationSettings: SyncNotificationSettingsSchema.optional(),
  theme: SyncThemeSchema,
  colorTheme: SyncColorThemeSchema.optional(),
  locale: SyncLocaleSchema.optional(),
});

export type WorkspaceSnapshot = z.infer<typeof WorkspaceSnapshotSchema>;

export const DEFAULT_SYNC_SALARY_PLAN: SyncSalaryPlan = {
  baseSalary: 0,
  preset: '50_30_20',
  needsPercentage: 50,
  debtPercentage: 0,
  wantsPercentage: 30,
  savingsPercentage: 20,
};

export const DEFAULT_SYNC_SENSORY_SETTINGS: SyncSensorySettings = {
  soundEnabled: true,
  hapticEnabled: true,
  tiltEnabled: true,
  volume: 0.5,
};

export const DEFAULT_SYNC_THEME: SyncTheme = 'light';
export const DEFAULT_SYNC_COLOR_THEME: SyncColorTheme = 'rose';
export const DEFAULT_SYNC_LOCALE: SyncLocale = 'th';

export const DEFAULT_SYNC_PLANNER_JOURNAL: SyncPlannerJournal = DEFAULT_PLANNER_JOURNAL_STATE;
export const DEFAULT_SYNC_NOTIFICATION_SETTINGS: SyncNotificationSettings =
  DEFAULT_NOTIFICATION_SETTINGS;
