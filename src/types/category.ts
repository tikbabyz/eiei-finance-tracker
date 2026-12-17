import { z } from 'zod';
import { TransactionTypeSchema } from './transaction';

export const CategoryBucketSchema = z.enum(['needs', 'wants', 'savings', 'debt']);
export type CategoryBucket = z.infer<typeof CategoryBucketSchema>;

export const CategorySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(50),
  type: TransactionTypeSchema,
  color: z.string().min(1),
  icon: z.string().min(1),
  bucket: CategoryBucketSchema.optional(),
  isSystem: z.boolean().default(false),
  createdAt: z.string(),
});

export type Category = z.infer<typeof CategorySchema>;

export const CreateCategorySchema = z.object({
  name: z.string().min(1, 'กรุณาระบุชื่อหมวดหมู่').max(50, 'ชื่อหมวดหมู่ต้องไม่เกิน 50 ตัวอักษร'),
  type: TransactionTypeSchema,
  color: z.string().min(1, 'กรุณาเลือกสีประจำหมวดหมู่'),
  icon: z.string().min(1, 'กรุณาเลือกไอคอนประจำหมวดหมู่'),
  bucket: CategoryBucketSchema.optional(),
});

export const CreateCategoryDTOSchema = CreateCategorySchema;
export type CreateCategoryDTO = z.input<typeof CreateCategorySchema>;

export const UpdateCategorySchema = z.object({
  name: z.string().min(1).max(50).optional(),
  color: z.string().min(1).optional(),
  icon: z.string().min(1).optional(),
  bucket: CategoryBucketSchema.optional(),
});

export const UpdateCategoryDTOSchema = UpdateCategorySchema;
export type UpdateCategoryDTO = z.input<typeof UpdateCategorySchema>;
