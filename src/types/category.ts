import { z } from 'zod';
import { TransactionTypeSchema, TransactionType } from './transaction';

export const CategorySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(50),
  type: TransactionTypeSchema,
  color: z.string().min(1),
  icon: z.string().min(1),
  isSystem: z.boolean().default(false),
  createdAt: z.string(),
});

export type Category = z.infer<typeof CategorySchema>;

export const CreateCategorySchema = z.object({
  name: z.string().min(1, 'กรุณาระบุชื่อหมวดหมู่').max(50, 'ชื่อหมวดหมู่ต้องไม่เกิน 50 ตัวอักษร'),
  type: TransactionTypeSchema,
  color: z.string().min(1, 'กรุณาเลือกสีประจำหมวดหมู่'),
  icon: z.string().min(1, 'กรุณาเลือกไอคอนประจำหมวดหมู่'),
});

export type CreateCategoryDTO = z.infer<typeof CreateCategorySchema>;

export const UpdateCategorySchema = z.object({
  name: z.string().min(1).max(50).optional(),
  color: z.string().optional(),
  icon: z.string().optional(),
});

export type UpdateCategoryDTO = z.infer<typeof UpdateCategorySchema>;
