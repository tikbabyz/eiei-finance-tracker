import { z } from 'zod';

export const RecurringFrequencySchema = z.enum(['daily', 'weekly', 'monthly', 'yearly']);
export type RecurringFrequency = z.infer<typeof RecurringFrequencySchema>;

export const RecurringTransactionSchema = z.object({
  id: z.string().min(1, 'ต้องมีรหัสรายการประจำ'),
  name: z.string().min(1, 'กรุณาระบุชื่อรายการประจำ').max(100),
  type: z.enum(['income', 'expense']),
  amount: z.number().positive('จำนวนเงินต้องมากกว่า 0'),
  categoryId: z.string().min(1, 'กรุณาเลือกหมวดหมู่'),
  frequency: RecurringFrequencySchema.default('monthly'),
  dayOfMonth: z.number().min(1).max(31).optional(), // 1 - 31 สำหรับรายเดือน/รายปี
  dayOfWeek: z.number().min(0).max(6).optional(), // 0 = อาทิตย์, 1 = จันทร์, ..., 6 = เสาร์
  monthOfYear: z.number().min(1).max(12).optional(), // 1 - 12 สำหรับรายปี
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'รูปแบบวันที่ต้องเป็น YYYY-MM-DD'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'รูปแบบวันที่ต้องเป็น YYYY-MM-DD').optional(),
  lastProcessedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'รูปแบบวันที่ต้องเป็น YYYY-MM-DD').optional(),
  isActive: z.boolean().default(true),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type RecurringTransaction = z.infer<typeof RecurringTransactionSchema>;

export const CreateRecurringTransactionDTOSchema = RecurringTransactionSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastProcessedDate: true,
}).extend({
  frequency: RecurringFrequencySchema.default('monthly'),
  isActive: z.boolean().default(true),
});

export type CreateRecurringTransactionDTO = z.input<typeof CreateRecurringTransactionDTOSchema>;

export const UpdateRecurringTransactionDTOSchema = CreateRecurringTransactionDTOSchema.partial().extend({
  lastProcessedDate: z.string().optional(),
  isActive: z.boolean().optional(),
});

export type UpdateRecurringTransactionDTO = z.input<typeof UpdateRecurringTransactionDTOSchema>;
