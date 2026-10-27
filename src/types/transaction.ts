import { z } from 'zod';

export type TransactionType = 'income' | 'expense';

export const TransactionTypeSchema = z.enum(['income', 'expense']);

export const TransactionSchema = z.object({
  id: z.string().uuid(),
  type: TransactionTypeSchema,
  amount: z.number().positive().max(999999999.99),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
  categoryId: z.string().min(1),
  description: z.string().max(255).default(''),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Transaction = z.infer<typeof TransactionSchema>;

export const CreateTransactionSchema = z.object({
  type: TransactionTypeSchema,
  amount: z.number().positive().max(999999999.99),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
  categoryId: z.string().min(1),
  description: z.string().max(255).optional().default(''),
});

export type CreateTransactionDTO = z.infer<typeof CreateTransactionSchema>;

export const UpdateTransactionSchema = CreateTransactionSchema.partial();

export type UpdateTransactionDTO = z.infer<typeof UpdateTransactionSchema>;
