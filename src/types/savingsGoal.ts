import { z } from 'zod';

export const SavingsGoalSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1, 'กรุณาระบุชื่อเป้าหมาย').max(60, 'ชื่อเป้าหมายต้องไม่เกิน 60 ตัวอักษร'),
  targetAmount: z.number().positive('ยอดเป้าหมายต้องมากกว่า 0'),
  currentAmount: z.number().nonnegative().default(0),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  color: z.string().min(1).default('#10b981'),
  icon: z.string().min(1).default('PiggyBank'),
  notes: z.string().max(255).optional().default(''),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type SavingsGoal = z.infer<typeof SavingsGoalSchema>;

export const CreateSavingsGoalSchema = z.object({
  name: z.string().min(1, 'กรุณาระบุชื่อเป้าหมาย').max(60),
  targetAmount: z.number().positive('ยอดเป้าหมายต้องมากกว่า 0'),
  currentAmount: z.number().nonnegative().optional().default(0),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  color: z.string().min(1).default('#10b981'),
  icon: z.string().min(1).default('PiggyBank'),
  notes: z.string().max(255).optional().default(''),
});

export type CreateSavingsGoalDTO = z.input<typeof CreateSavingsGoalSchema>;

export const UpdateSavingsGoalSchema = CreateSavingsGoalSchema.partial();

export type UpdateSavingsGoalDTO = z.input<typeof UpdateSavingsGoalSchema>;
