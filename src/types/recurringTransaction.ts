import { z } from 'zod';
import { isValidCalendarDate } from '../utils/dateUtils';

export const RecurringFrequencySchema = z.enum(['daily', 'weekly', 'monthly', 'yearly']);
export type RecurringFrequency = z.infer<typeof RecurringFrequencySchema>;

const CalendarDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'รูปแบบวันที่ต้องเป็น YYYY-MM-DD')
  .refine(isValidCalendarDate, 'วันที่ไม่อยู่ในปฏิทินจริง');

const RecurringTransactionFieldsBaseSchema = z.object({
  name: z.string().min(1, 'กรุณาระบุชื่อรายการประจำ').max(100),
  type: z.enum(['income', 'expense']),
  amount: z.number().positive('จำนวนเงินต้องมากกว่า 0').max(999999999.99),
  categoryId: z.string().min(1, 'กรุณาเลือกหมวดหมู่'),
  frequency: RecurringFrequencySchema,
  dayOfMonth: z.number().int().min(1).max(31).optional(), // 1 - 31 สำหรับรายเดือน/รายปี
  dayOfWeek: z.number().int().min(0).max(6).optional(), // 0 = อาทิตย์, 1 = จันทร์, ..., 6 = เสาร์
  monthOfYear: z.number().int().min(1).max(12).optional(), // 1 - 12 สำหรับรายปี
  startDate: CalendarDateSchema,
  endDate: CalendarDateSchema.optional(),
  lastProcessedDate: CalendarDateSchema.optional(),
  isActive: z.boolean(),
});

const RecurringTransactionBaseSchema = RecurringTransactionFieldsBaseSchema.extend({
  id: z.string().min(1, 'ต้องมีรหัสรายการประจำ'),
  frequency: RecurringFrequencySchema.default('monthly'),
  isActive: z.boolean().default(true),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const RecurringTransactionSchema = RecurringTransactionBaseSchema.refine(
  (data) => !data.endDate || data.endDate >= data.startDate,
  {
    message: 'วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่มต้น',
    path: ['endDate'],
  }
);

export type RecurringTransaction = z.infer<typeof RecurringTransactionSchema>;

export const CreateRecurringTransactionDTOSchema = RecurringTransactionFieldsBaseSchema.omit({
  lastProcessedDate: true,
})
  .extend({
    frequency: RecurringFrequencySchema.default('monthly'),
    isActive: z.boolean().default(true),
  })
  .refine((data) => !data.endDate || data.endDate >= data.startDate, {
    message: 'วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่มต้น',
    path: ['endDate'],
  });

export type CreateRecurringTransactionDTO = z.input<typeof CreateRecurringTransactionDTOSchema>;

export const UpdateRecurringTransactionDTOSchema = RecurringTransactionFieldsBaseSchema.partial()
  .extend({
    endDate: CalendarDateSchema.nullable().optional(),
    lastProcessedDate: CalendarDateSchema.nullable().optional(),
  })
  .refine((data) => !data.endDate || !data.startDate || data.endDate >= data.startDate, {
    message: 'วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่มต้น',
    path: ['endDate'],
  });

export type UpdateRecurringTransactionDTO = z.input<typeof UpdateRecurringTransactionDTOSchema>;
