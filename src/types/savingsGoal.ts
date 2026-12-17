import { z } from 'zod';
import { isValidCalendarDate } from '../utils/dateUtils';

const CalendarDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'รูปแบบวันที่ต้องเป็น YYYY-MM-DD')
  .refine(isValidCalendarDate, 'วันที่ไม่อยู่ในปฏิทินจริง');

export const SavingsGoalSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1, 'กรุณาระบุชื่อเป้าหมาย').max(60, 'ชื่อเป้าหมายต้องไม่เกิน 60 ตัวอักษร'),
  targetAmount: z.number().positive('ยอดเป้าหมายต้องมากกว่า 0').max(999999999.99),
  currentAmount: z.number().nonnegative().max(999999999.99).default(0),
  deadline: CalendarDateSchema.optional(),
  color: z.string().min(1).default('#10b981'),
  icon: z.string().min(1).default('PiggyBank'),
  notes: z.string().max(255).optional().default(''),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type SavingsGoal = z.infer<typeof SavingsGoalSchema>;

const SavingsGoalFieldsBaseSchema = z.object({
  name: z.string().min(1, 'กรุณาระบุชื่อเป้าหมาย').max(60),
  targetAmount: z.number().positive('ยอดเป้าหมายต้องมากกว่า 0').max(999999999.99),
  currentAmount: z.number().nonnegative().max(999999999.99),
  deadline: CalendarDateSchema.optional(),
  color: z.string().min(1),
  icon: z.string().min(1),
  notes: z.string().max(255),
});

export const CreateSavingsGoalSchema = SavingsGoalFieldsBaseSchema.extend({
  currentAmount: z.number().nonnegative().max(999999999.99).optional().default(0),
  color: z.string().min(1).default('#10b981'),
  icon: z.string().min(1).default('PiggyBank'),
  notes: z.string().max(255).optional().default(''),
});

export const CreateSavingsGoalDTOSchema = CreateSavingsGoalSchema;
export type CreateSavingsGoalDTO = z.input<typeof CreateSavingsGoalSchema>;

export const UpdateSavingsGoalSchema = SavingsGoalFieldsBaseSchema.partial().extend({
  deadline: CalendarDateSchema.nullable().optional(),
});

export const UpdateSavingsGoalDTOSchema = UpdateSavingsGoalSchema;
export type UpdateSavingsGoalDTO = z.input<typeof UpdateSavingsGoalSchema>;
export type SavingsGoalUpdateDTO = UpdateSavingsGoalDTO;
