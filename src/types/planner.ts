import { z } from 'zod';
import { isValidCalendarDate, isValidMonthString } from '../utils/dateUtils';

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

export const PlannerTaskFlowTypeSchema = z.enum(['expense', 'income']);
export type PlannerTaskFlowType = z.infer<typeof PlannerTaskFlowTypeSchema>;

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
  flowType: PlannerTaskFlowTypeSchema.optional(),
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
  flowType: PlannerTaskFlowTypeSchema.optional(),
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
  flowType: PlannerTaskFlowTypeSchema.nullable().optional(),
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

// ============================================================================
// Wave A1 Mochi Digital Planner Journal & Sticker Types
// ============================================================================

export const MOCHI_STICKER_IDS = [
  'mochi_bear',
  'mochi_happy',
  'mochi_sleepy',
  'mochi_coffee',
  'mochi_tea',
  'pink_heart',
  'gingham_heart',
  'sparkle',
  'ribbon_bow',
  'cherry',
  'cake',
  'tree',
  'flower',
  'sweater',
  'headphones',
  'tote_bag',
  'piggy_bank',
  'coin_star',
  'book',
  'dumbbell',
  'cloud',
  'moon',
  'gift',
  'paw',
  'xmas_tree',
  'xmas_santa',
  'xmas_snowman',
  'xmas_reindeer',
  'xmas_stocking',
  'xmas_gingerbread',
  'xmas_wreath',
  'xmas_snowflake',
  'xmas_candy_cane',
  'xmas_ornament',
  // Cute Pets Pack (6)
  'pet_cat',
  'pet_bunny',
  'pet_shiba',
  'pet_duck',
  'pet_panda',
  'pet_frog',
  // Cafe & Sweets Pack (7)
  'cafe_matcha',
  'cafe_croissant',
  'cafe_donut',
  'cafe_pudding',
  'cafe_icecream',
  'cafe_strawberry',
  'cafe_ramen',
  // Money & Shopping Pack (6)
  'fin_payday',
  'fin_shopping_bag',
  'fin_parcel',
  'fin_card',
  'fin_paid_stamp',
  'fin_money_bag',
  // Planner & Mood Pack (6)
  'plan_washi_pink',
  'plan_washi_mint',
  'plan_important',
  'plan_good_day',
  'plan_rainbow',
  'plan_sun',
  // Festivals Pack (5)
  'fest_cake_bday',
  'fest_firework',
  'fest_valentine',
  'fest_sakura',
  'fest_pumpkin',
] as const;

export const MochiStickerIdSchema = z.enum(MOCHI_STICKER_IDS);
export type MochiStickerId = z.infer<typeof MochiStickerIdSchema>;

export const MAX_STICKERS_PER_DAY = 4;
export const MAX_PLACED_STICKERS_PER_DAY = 8;
export const MAX_MONTH_STICKERS = 24;

export const PLACED_STICKER_BOUNDS = {
  MIN_X: -5,
  MAX_X: 105,
  MIN_Y: -5,
  MAX_Y: 105,
  MIN_SCALE: 0.35,
  MAX_SCALE: 5.0,
  MIN_ROTATION: -180,
  MAX_ROTATION: 180,
} as const;

export const PlacedStickerSchema = z.object({
  instanceId: z.string().min(1),
  stickerId: MochiStickerIdSchema,
  x: z.number().finite().min(PLACED_STICKER_BOUNDS.MIN_X).max(PLACED_STICKER_BOUNDS.MAX_X),
  y: z.number().finite().min(PLACED_STICKER_BOUNDS.MIN_Y).max(PLACED_STICKER_BOUNDS.MAX_Y),
  scale: z
    .number()
    .finite()
    .min(PLACED_STICKER_BOUNDS.MIN_SCALE)
    .max(PLACED_STICKER_BOUNDS.MAX_SCALE),
  rotation: z
    .number()
    .finite()
    .min(PLACED_STICKER_BOUNDS.MIN_ROTATION)
    .max(PLACED_STICKER_BOUNDS.MAX_ROTATION),
});
export type PlacedSticker = z.infer<typeof PlacedStickerSchema>;

const DEFAULT_STICKER_SLOTS: ReadonlyArray<{
  x: number;
  y: number;
  scale: number;
  rotation: number;
}> = [
  { x: 78, y: 24, scale: 1, rotation: -6 },
  { x: 54, y: 26, scale: 1, rotation: 5 },
  { x: 80, y: 68, scale: 1, rotation: 7 },
  { x: 24, y: 72, scale: 1, rotation: -8 },
  { x: 52, y: 62, scale: 1, rotation: -4 },
  { x: 30, y: 38, scale: 1, rotation: 6 },
  { x: 74, y: 46, scale: 1, rotation: -5 },
  { x: 40, y: 80, scale: 1, rotation: 4 },
];

export function getDefaultStickerSlot(index: number): {
  x: number;
  y: number;
  scale: number;
  rotation: number;
} {
  const safeIndex = Number.isFinite(index) ? Math.max(0, Math.floor(index)) : 0;
  const slot = DEFAULT_STICKER_SLOTS[safeIndex % DEFAULT_STICKER_SLOTS.length];
  return { ...slot };
}

const MonthStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}$/, 'รูปแบบเดือนต้องเป็น YYYY-MM')
  .refine(isValidMonthString, 'เดือนต้องอยู่ระหว่าง 01-12');

export const MochiPriorityItemSchema = z.object({
  id: z.string().min(1),
  text: z
    .string()
    .trim()
    .min(1, 'กรุณาระบุข้อความเป้าหมายสำคัญ')
    .max(120, 'เป้าหมายสำคัญต้องไม่เกิน 120 ตัวอักษร'),
  done: z.boolean().default(false),
});
export type MochiPriorityItem = z.infer<typeof MochiPriorityItemSchema>;

export const MonthlyJournalNoteSchema = z.object({
  month: MonthStringSchema,
  priorities: z.array(MochiPriorityItemSchema).default([]),
  memo: z.string().max(1000, 'บันทึกประจำเดือนต้องไม่เกิน 1,000 ตัวอักษร').default(''),
  quote: z.string().max(240, 'คำคมหรือกำลังใจต้องไม่เกิน 240 ตัวอักษร').default(''),
  updatedAt: z.string(),
});
export type MonthlyJournalNote = z.infer<typeof MonthlyJournalNoteSchema>;

export const PlannerJournalStateSchema = z.object({
  weekStartsOnMonday: z.boolean().default(true),
  monthlyNotes: z.record(MonthStringSchema, MonthlyJournalNoteSchema).default({}),
  dayStickers: z
    .record(CalendarDateSchema, z.array(MochiStickerIdSchema).max(MAX_STICKERS_PER_DAY))
    .default({}),
  placedStickers: z
    .record(CalendarDateSchema, z.array(PlacedStickerSchema).max(MAX_PLACED_STICKERS_PER_DAY))
    .default({}),
  monthStickers: z
    .record(MonthStringSchema, z.array(PlacedStickerSchema).max(MAX_MONTH_STICKERS))
    .default({}),
});
export type PlannerJournalState = z.infer<typeof PlannerJournalStateSchema>;

export const DEFAULT_PLANNER_JOURNAL_STATE: PlannerJournalState = {
  weekStartsOnMonday: true,
  monthlyNotes: {},
  dayStickers: {},
  placedStickers: {},
  monthStickers: {},
};
