import { z } from 'zod';
import { isValidCalendarDate } from '../utils/dateUtils';

export type TransactionType = 'income' | 'expense';

export const TransactionTypeSchema = z.enum(['income', 'expense']);

export const TransferKindSchema = z.enum([
  'book_transfer',
  'savings_deposit',
  'savings_withdraw',
]);
export type TransferKind = z.infer<typeof TransferKindSchema>;

const CalendarDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
  .refine(isValidCalendarDate, 'วันที่ไม่อยู่ในปฏิทินจริง');

export const TransactionSchema = z.object({
  id: z.string().uuid(),
  type: TransactionTypeSchema,
  amount: z.number().positive().max(999999999.99),
  date: CalendarDateSchema,
  categoryId: z.string().min(1),
  description: z.string().max(255).default(''),
  bookId: z.string().min(1).optional(),
  transferGroupId: z.string().min(1).max(128).optional(),
  transferKind: TransferKindSchema.optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Transaction = z.infer<typeof TransactionSchema>;

const TransactionFieldsBaseSchema = z.object({
  type: TransactionTypeSchema,
  amount: z.number().positive().max(999999999.99),
  date: CalendarDateSchema,
  categoryId: z.string().min(1),
  description: z.string().max(255).optional(),
  bookId: z.string().min(1).optional(),
  transferGroupId: z.string().min(1).max(128).optional(),
  transferKind: TransferKindSchema.optional(),
});

export const CreateTransactionSchema = TransactionFieldsBaseSchema.extend({
  description: z.string().max(255).optional().default(''),
});

export type CreateTransactionDTO = z.input<typeof CreateTransactionSchema>;

export const UpdateTransactionSchema = TransactionFieldsBaseSchema.partial();

export type UpdateTransactionDTO = z.input<typeof UpdateTransactionSchema>;
