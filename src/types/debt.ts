import { z } from 'zod';

export const DebtTypeSchema = z.enum([
  'credit_card',
  'installment_0',
  'personal_loan',
  'auto_loan',
  'mortgage',
  'student_loan',
  'other',
]);

export type DebtType = z.infer<typeof DebtTypeSchema>;

export const DebtItemSchema = z.object({
  id: z.string().min(1),
  name: z
    .string()
    .trim()
    .min(1, 'กรุณาระบุชื่อรายการหนี้สิน')
    .max(80, 'ชื่อหนี้สินต้องไม่เกิน 80 ตัวอักษร'),
  debtType: DebtTypeSchema,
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
  notes: z.string().max(255).optional(),
});

export const CreateDebtDTOSchema = DebtFieldsBaseSchema.extend({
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
  remainingMonths: z.number().int().min(0).nullable().optional(),
  totalMonths: z.number().int().min(1).nullable().optional(),
  notes: z.string().max(255).nullable().optional(),
});

export type UpdateDebtDTO = z.input<typeof UpdateDebtDTOSchema>;
