import { z } from 'zod';
import { isValidCalendarDate, isValidMonthString, round2 } from '../utils/dateUtils';

export const DebtTypeSchema = z.enum([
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

export type DebtType = z.infer<typeof DebtTypeSchema>;

export const DebtPaymentModeSchema = z.enum(['fixed', 'variable']);
export type DebtPaymentMode = z.infer<typeof DebtPaymentModeSchema>;

export const DebtMonthlyScheduleItemSchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/, 'รูปแบบเดือนต้องเป็น YYYY-MM')
    .refine(isValidMonthString, 'เดือนไม่ถูกต้อง'),
  amount: z.number().nonnegative('ยอดชำระรายเดือนต้องไม่ติดลบ').max(999999999.99),
  isPaid: z.boolean().default(false),
  paidAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'รูปแบบวันที่ชำระต้องเป็น YYYY-MM-DD')
    .refine(isValidCalendarDate, 'วันที่ชำระไม่ถูกต้อง')
    .optional(),
  note: z.string().max(120, 'หมายเหตุต้องไม่เกิน 120 ตัวอักษร').optional(),
});

export type DebtMonthlyScheduleItem = z.infer<typeof DebtMonthlyScheduleItemSchema>;
export type DebtMonthlyScheduleItemInput = z.input<typeof DebtMonthlyScheduleItemSchema>;

const DateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'รูปแบบวันที่ต้องเป็น YYYY-MM-DD')
  .refine(isValidCalendarDate, 'วันที่ไม่ถูกต้อง');

const MonthStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}$/, 'รูปแบบเดือนต้องเป็น YYYY-MM')
  .refine(isValidMonthString, 'เดือนไม่ถูกต้อง');

export const DebtPaymentRecordSchema = z.object({
  id: z.string().min(1),
  date: DateStringSchema,
  totalPaid: z.number().nonnegative().max(999999999.99),
  interestPaid: z.number().nonnegative().max(999999999.99),
  feePaid: z.number().nonnegative().max(999999999.99).default(0),
  principalPaid: z.number().nonnegative().max(999999999.99),
  balanceAfter: z.number().nonnegative().max(999999999.99),
  targetMonth: MonthStringSchema.optional(),
  note: z.string().max(120, 'หมายเหตุต้องไม่เกิน 120 ตัวอักษร').optional(),
});

export type DebtPaymentRecord = z.infer<typeof DebtPaymentRecordSchema>;

export const DebtDrawdownRecordSchema = z.object({
  id: z.string().min(1),
  date: DateStringSchema,
  amount: z.number().positive().max(999999999.99),
  balanceAfter: z.number().nonnegative().max(999999999.99),
  note: z.string().max(120, 'หมายเหตุต้องไม่เกิน 120 ตัวอักษร').optional(),
});

export type DebtDrawdownRecord = z.infer<typeof DebtDrawdownRecordSchema>;

const CreditLimitSchema = z.number().min(0, 'วงเงินต้องไม่ติดลบ').max(999999999.99);
const StatementDaySchema = z.number().int().min(1).max(31);
const MinPaymentPctSchema = z.number().min(0).max(100);
const MinPaymentFloorSchema = z.number().min(0).max(999999999.99);

export const DebtItemSchema = z.object({
  id: z.string().min(1),
  name: z
    .string()
    .trim()
    .min(1, 'กรุณาระบุชื่อรายการหนี้สิน')
    .max(80, 'ชื่อหนี้สินต้องไม่เกิน 80 ตัวอักษร'),
  debtType: DebtTypeSchema,
  provider: z.string().trim().max(60, 'ชื่อผู้ให้บริการต้องไม่เกิน 60 ตัวอักษร').optional(),
  paymentMode: DebtPaymentModeSchema.default('fixed'),
  monthlySchedule: z.array(DebtMonthlyScheduleItemSchema).default([]),
  totalAmount: z
    .number()
    .positive('ยอดหนี้ทั้งหมดต้องมากกว่า 0')
    .max(999999999.99),
  remainingBalance: z
    .number()
    .nonnegative('ยอดคงเหลือต้องไม่ติดลบ')
    .max(999999999.99),
  interestRateAPR: z
    .number()
    .min(0, 'อัตราดอกเบี้ยต้องไม่ติดลบ')
    .max(100, 'อัตราดอกเบี้ยต้องไม่เกิน 100%'),
  monthlyPayment: z
    .number()
    .nonnegative('ยอดผ่อนต่อเดือนต้องไม่ติดลบ')
    .max(999999999.99),
  dueDayOfMonth: z.number().int().min(1).max(31),
  remainingMonths: z.number().int().min(0).optional(),
  totalMonths: z.number().int().min(1).optional(),
  isZeroPercent: z.boolean().default(false),
  isActive: z.boolean().default(true),
  notes: z.string().max(255).optional(),
  creditLimit: CreditLimitSchema.optional(),
  statementDay: StatementDaySchema.optional(),
  minPaymentPct: MinPaymentPctSchema.optional(),
  minPaymentFloor: MinPaymentFloorSchema.optional(),
  lastPaymentDate: DateStringSchema.optional(),
  paymentHistory: z.array(DebtPaymentRecordSchema).optional(),
  drawdownHistory: z.array(DebtDrawdownRecordSchema).optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type DebtItem = z.infer<typeof DebtItemSchema>;

const DebtFieldsBaseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'กรุณาระบุชื่อรายการหนี้สิน')
    .max(80, 'ชื่อหนี้สินต้องไม่เกิน 80 ตัวอักษร'),
  debtType: DebtTypeSchema,
  provider: z.string().trim().max(60, 'ชื่อผู้ให้บริการต้องไม่เกิน 60 ตัวอักษร').optional(),
  paymentMode: DebtPaymentModeSchema,
  monthlySchedule: z.array(DebtMonthlyScheduleItemSchema),
  totalAmount: z
    .number()
    .positive('ยอดหนี้ทั้งหมดต้องมากกว่า 0')
    .max(999999999.99),
  remainingBalance: z
    .number()
    .nonnegative('ยอดคงเหลือต้องไม่ติดลบ')
    .max(999999999.99),
  interestRateAPR: z
    .number()
    .min(0, 'อัตราดอกเบี้ยต้องไม่ติดลบ')
    .max(100, 'อัตราดอกเบี้ยต้องไม่เกิน 100%'),
  monthlyPayment: z
    .number()
    .nonnegative('ยอดผ่อนต่อเดือนต้องไม่ติดลบ')
    .max(999999999.99),
  dueDayOfMonth: z.number().int().min(1).max(31),
  remainingMonths: z.number().int().min(0).optional(),
  totalMonths: z.number().int().min(1).optional(),
  isZeroPercent: z.boolean(),
  isActive: z.boolean(),
  creditLimit: CreditLimitSchema.optional(),
  statementDay: StatementDaySchema.optional(),
  minPaymentPct: MinPaymentPctSchema.optional(),
  minPaymentFloor: MinPaymentFloorSchema.optional(),
  lastPaymentDate: DateStringSchema.optional(),
  notes: z.string().max(255).optional(),
});

export const CreateDebtDTOSchema = DebtFieldsBaseSchema.extend({
  paymentHistory: z.array(DebtPaymentRecordSchema).default([]),
  drawdownHistory: z.array(DebtDrawdownRecordSchema).default([]),
  paymentMode: DebtPaymentModeSchema.default('fixed'),
  monthlySchedule: z.array(DebtMonthlyScheduleItemSchema).default([]),
  interestRateAPR: z
    .number()
    .min(0, 'อัตราดอกเบี้ยต้องไม่ติดลบ')
    .max(100, 'อัตราดอกเบี้ยต้องไม่เกิน 100%')
    .default(0),
  isZeroPercent: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export type CreateDebtDTO = z.input<typeof CreateDebtDTOSchema>;

export const UpdateDebtDTOSchema = DebtFieldsBaseSchema.partial().extend({
  provider: z.string().trim().max(60, 'ชื่อผู้ให้บริการต้องไม่เกิน 60 ตัวอักษร').nullable().optional(),
  paymentMode: DebtPaymentModeSchema.optional(),
  monthlySchedule: z.array(DebtMonthlyScheduleItemSchema).optional(),
  remainingMonths: z.number().int().min(0).nullable().optional(),
  totalMonths: z.number().int().min(1).nullable().optional(),
  notes: z.string().max(255).nullable().optional(),
  creditLimit: CreditLimitSchema.nullable().optional(),
  statementDay: StatementDaySchema.nullable().optional(),
  minPaymentPct: MinPaymentPctSchema.nullable().optional(),
  minPaymentFloor: MinPaymentFloorSchema.nullable().optional(),
  lastPaymentDate: DateStringSchema.nullable().optional(),
  paymentHistory: z.array(DebtPaymentRecordSchema).optional(),
  drawdownHistory: z.array(DebtDrawdownRecordSchema).optional(),
});

export type UpdateDebtDTO = z.input<typeof UpdateDebtDTOSchema>;

export interface ThaiDebtProductPreset {
  key: 'umay_plus' | 'seasycash' | 'spaylater' | 'tiktok_paylater' | 'credit_card';
  label: string;
  provider: string;
  debtType: DebtType;
  paymentMode: DebtPaymentMode;
  isZeroPercent: boolean;
  referenceApr: number;
  minPaymentPct?: number;
  minPaymentFloor?: number;
  tip: string;
}

/** Quick-pick presets for popular Thai credit / BNPL products (reference APRs, not guaranteed offers). */
export const THAI_DEBT_PRODUCT_PRESETS: readonly ThaiDebtProductPreset[] = [
  {
    key: 'umay_plus',
    label: 'บัตรกดเงินสด ยูเมะพลัส (Umay+)',
    provider: 'ยูเมะพลัส (Umay+)',
    debtType: 'cash_card',
    paymentMode: 'fixed',
    isZeroPercent: false,
    referenceApr: 25,
    minPaymentPct: 3,
    minPaymentFloor: 200,
    tip: 'คิดดอกเบี้ย+ค่าธรรมเนียมวงเงินรายวันสูงสุด 25%/ปี (พรีเมียร์ ~19.8%) ขั้นต่ำ 3% หรือ 200฿',
  },
  {
    key: 'seasycash',
    label: 'Shopee SEasyCash (เงินกู้)',
    provider: 'Shopee SEasyCash',
    debtType: 'personal_loan',
    paymentMode: 'variable',
    isZeroPercent: false,
    referenceApr: 25,
    tip: 'สินเชื่อดิจิทัลสูงสุด 25%/ปี หรือนาโนไฟแนนซ์ 33%/ปี ลดต้นลดดอก กดหลายสัญญาได้',
  },
  {
    key: 'spaylater',
    label: 'Shopee SPayLater',
    provider: 'Shopee SPayLater',
    debtType: 'bnpl',
    paymentMode: 'variable',
    isZeroPercent: false,
    referenceApr: 25,
    tip: 'จ่ายเต็ม 1 เดือน 0% / ผ่อน 2–12 เดือน สูงสุด 15–25%/ปี ยอดแต่ละเดือนไม่เท่ากัน',
  },
  {
    key: 'tiktok_paylater',
    label: 'TikTok PayLater',
    provider: 'TikTok PayLater',
    debtType: 'bnpl',
    paymentMode: 'variable',
    isZeroPercent: false,
    referenceApr: 25,
    tip: 'สูงสุด 25%/ปี (~2.08%/เดือน) ลดต้นลดดอก แม้ผ่อน 1 เดือนก็คิดดอกเบี้ยทันที',
  },
  {
    key: 'credit_card',
    label: 'บัตรเครดิตไทย',
    provider: 'บัตรเครดิต',
    debtType: 'credit_card',
    paymentMode: 'fixed',
    isZeroPercent: false,
    referenceApr: 16,
    minPaymentPct: 8,
    minPaymentFloor: 500,
    tip: 'สูงสุด 16%/ปี ขั้นต่ำ 8% (ธปท.) จ่ายเต็มปลอดดอกเบี้ย 45–55 วัน จ่ายไม่เต็มคิดดอกเบี้ยย้อนหลัง',
  },
];

export interface DebtMonthPaymentInfo {
  amount: number;
  isPaid: boolean;
  scheduled: boolean;
  note?: string;
}

/**
 * Resolve the required payment for a debt in a specific YYYY-MM month.
 * - For `variable` debts (e.g. Shopee SPayLater / TikTok PayLater), looks up `monthlySchedule`.
 * - For `fixed` debts, returns `debt.monthlyPayment` when the debt is active and has remaining balance.
 */
export function getDebtPaymentForMonth(debt: DebtItem, monthStr: string): DebtMonthPaymentInfo {
  if (debt.paymentMode === 'variable') {
    const schedule = debt.monthlySchedule ?? [];
    const entry = schedule.find((item) => item.month === monthStr);
    if (!entry) {
      return { amount: 0, isPaid: false, scheduled: false };
    }
    return {
      amount: round2(Math.max(0, entry.amount)),
      isPaid: Boolean(entry.isPaid),
      scheduled: true,
      ...(entry.note ? { note: entry.note } : {}),
    };
  }

  return {
    amount: round2(Math.max(0, debt.monthlyPayment)),
    isPaid: false,
    scheduled: debt.isActive && debt.remainingBalance > 0 && debt.monthlyPayment > 0,
  };
}

/**
 * Return the earliest unpaid schedule item with amount > 0.
 * When `fromMonth` is provided (YYYY-MM), restricts to items on or after `fromMonth`.
 */
export function getNextUnpaidScheduleItem(
  debt: DebtItem,
  fromMonth?: string
): DebtMonthlyScheduleItem | undefined {
  const schedule = [...(debt.monthlySchedule ?? [])].sort((a, b) =>
    a.month.localeCompare(b.month)
  );
  const validFrom = fromMonth && isValidMonthString(fromMonth) ? fromMonth : undefined;

  return schedule.find((item) => {
    if (item.isPaid || item.amount <= 0) return false;
    if (validFrom && item.month < validFrom) return false;
    return true;
  });
}

export interface VariableDebtTotals {
  totalAmount: number;
  remainingBalance: number;
  remainingMonths: number;
  totalMonths: number;
  nextMonthlyPayment: number;
}

/**
 * Recompute summary totals from a variable debt's monthly schedule.
 */
export function recomputeVariableDebtTotals(
  schedule: DebtMonthlyScheduleItem[]
): VariableDebtTotals {
  const sorted = [...schedule].sort((a, b) => a.month.localeCompare(b.month));
  const totalAmount = round2(
    sorted.reduce((sum, item) => sum + round2(Math.max(0, item.amount)), 0)
  );
  const unpaid = sorted.filter((item) => !item.isPaid && item.amount > 0);
  const remainingBalance = round2(
    unpaid.reduce((sum, item) => sum + round2(Math.max(0, item.amount)), 0)
  );
  const remainingMonths = unpaid.length;
  const totalMonths = sorted.length;
  const nextMonthlyPayment = unpaid.length > 0 ? round2(Math.max(0, unpaid[0].amount)) : 0;

  return {
    totalAmount,
    remainingBalance,
    remainingMonths,
    totalMonths,
    nextMonthlyPayment,
  };
}
