import { z } from 'zod';
import { isValidCalendarDate } from '../utils/dateUtils';

export const LifeCategorySchema = z.enum([
  'work',
  'personal',
  'health',
  'errand',
  'finance',
  'family',
  'other',
]);
export type LifeCategory = z.infer<typeof LifeCategorySchema>;

export const TaskPrioritySchema = z.enum(['high', 'medium', 'low']);
export type TaskPriority = z.infer<typeof TaskPrioritySchema>;

const CalendarDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'รูปแบบวันที่ต้องเป็น YYYY-MM-DD')
  .refine(isValidCalendarDate, 'วันที่ไม่อยู่ในปฏิทินจริง');

const TimeStringSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'รูปแบบเวลาต้องเป็น HH:MM (00:00-23:59)');

export const PlannerTaskSchema = z.object({
  id: z.string().min(1),
  title: z
    .string()
    .trim()
    .min(1, 'กรุณาระบุชื่อกิจกรรมหรือแผนงาน')
    .max(120, 'ชื่อแผนงานต้องไม่เกิน 120 ตัวอักษร'),
  date: CalendarDateSchema,
  time: TimeStringSchema.optional(),
  lifeCategory: LifeCategorySchema.default('personal'),
  priority: TaskPrioritySchema.default('medium'),
  isCompleted: z.boolean().default(false),
  estimatedCost: z.number().nonnegative('ค่าใช้จ่ายประมาณการต้องไม่ติดลบ').max(999999999.99).optional(),
  linkedCategoryId: z.string().min(1).optional(),
  linkedTransactionId: z.string().min(1).optional(),
  notes: z.string().max(255).optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type PlannerTask = z.infer<typeof PlannerTaskSchema>;

const PlannerTaskFieldsBaseSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'กรุณาระบุชื่อกิจกรรมหรือแผนงาน')
    .max(120, 'ชื่อแผนงานต้องไม่เกิน 120 ตัวอักษร'),
  date: CalendarDateSchema,
  time: TimeStringSchema.optional(),
  lifeCategory: LifeCategorySchema,
  priority: TaskPrioritySchema,
  isCompleted: z.boolean(),
  estimatedCost: z.number().nonnegative('ค่าใช้จ่ายประมาณการต้องไม่ติดลบ').max(999999999.99).optional(),
  linkedCategoryId: z.string().min(1).optional(),
  linkedTransactionId: z.string().min(1).optional(),
  notes: z.string().max(255).optional(),
});

export const CreatePlannerTaskDTOSchema = PlannerTaskFieldsBaseSchema.extend({
  lifeCategory: LifeCategorySchema.default('personal'),
  priority: TaskPrioritySchema.default('medium'),
  isCompleted: z.boolean().default(false),
});

export type CreatePlannerTaskDTO = z.input<typeof CreatePlannerTaskDTOSchema>;

export const UpdatePlannerTaskDTOSchema = PlannerTaskFieldsBaseSchema.partial().extend({
  time: TimeStringSchema.nullable().optional(),
  estimatedCost: z.number().nonnegative().max(999999999.99).nullable().optional(),
  linkedCategoryId: z.string().min(1).nullable().optional(),
  linkedTransactionId: z.string().min(1).nullable().optional(),
  notes: z.string().max(255).nullable().optional(),
});

export type UpdatePlannerTaskDTO = z.input<typeof UpdatePlannerTaskDTOSchema>;

// ============================================================================
// Wave 2 Planner Engine Types (Cashflow Calendar & Safe-to-Spend)
// ============================================================================

export type PlannedItemKind =
  | 'recurring_income'
  | 'recurring_expense'
  | 'debt_due'
  | 'actual_transaction'
  | 'daily_task';

export type PlannedItemStatus = 'paid' | 'upcoming' | 'due_today' | 'overdue' | 'completed';

export interface PlannedCashflowItem {
  id: string;
  sourceId: string;
  kind: PlannedItemKind;
  title: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM
  amount: number;
  direction: 'inflow' | 'outflow' | 'neutral';
  status: PlannedItemStatus;
  categoryId?: string;
  categoryName?: string;
  lifeCategory?: LifeCategory;
  priority?: TaskPriority;
  color?: string;
  icon?: string;
  notes?: string;
  linkedTransactionId?: string;
}

export interface CalendarDayCell {
  date: string; // YYYY-MM-DD
  dayOfMonth: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  plannedInflow: number;
  plannedOutflow: number;
  actualInflow: number;
  actualOutflow: number;
  netChange: number;
  items: PlannedCashflowItem[];
  taskCount: number;
  completedTaskCount: number;
  hasOverdue: boolean;
  hasDebtDue: boolean;
}

export interface SafeToSpendBreakdown {
  month: string; // YYYY-MM
  asOfDate: string; // YYYY-MM-DD
  actualIncomeToDate: number;
  actualExpenseToDate: number;
  currentNetBalance: number;
  expectedRemainingIncome: number;
  upcomingRecurringExpenses: number;
  upcomingDebtPayments: number;
  upcomingPlannedTaskCosts: number;
  plannedSavingsTarget: number;
  totalCommittedOutflows: number;
  safeToSpendTotal: number;
  remainingDaysInMonth: number;
  safeToSpendPerDay: number;
  status: 'comfortable' | 'tight' | 'deficit';
}

export interface MonthlyCashflowCalendar {
  month: string; // YYYY-MM
  label: string;
  days: CalendarDayCell[];
  items: PlannedCashflowItem[];
  totalPlannedInflow: number;
  totalPlannedOutflow: number;
  totalActualInflow: number;
  totalActualOutflow: number;
  projectedEndOfMonthNet: number;
  safeToSpend: SafeToSpendBreakdown;
  upcomingNext7Days: PlannedCashflowItem[];
  overdueItems: PlannedCashflowItem[];
}
