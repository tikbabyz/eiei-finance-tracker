import { z } from 'zod';

export const DEFAULT_BOOK_ID = 'book-default' as const;

const HexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, 'สีต้องอยู่ในรูปแบบ Hex (#RRGGBB)');

export const AccountBookSchema = z.object({
  id: z.string().min(1),
  name: z
    .string()
    .trim()
    .min(1, 'กรุณาระบุชื่อสมุดบัญชี')
    .max(40, 'ชื่อสมุดบัญชีต้องไม่เกิน 40 ตัวอักษร'),
  icon: z
    .string()
    .trim()
    .min(1, 'กรุณาเลือกไอคอนสมุดบัญชี')
    .max(40, 'ชื่อไอคอนต้องไม่เกิน 40 ตัวอักษร'),
  color: HexColorSchema,
  openingBalance: z
    .number()
    .finite()
    .min(-999999999.99)
    .max(999999999.99)
    .optional(),
  isDefault: z.boolean().default(false),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type AccountBook = z.infer<typeof AccountBookSchema>;

const BookFieldsBaseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'กรุณาระบุชื่อสมุดบัญชี')
    .max(40, 'ชื่อสมุดบัญชีต้องไม่เกิน 40 ตัวอักษร'),
  icon: z
    .string()
    .trim()
    .min(1, 'กรุณาเลือกไอคอนสมุดบัญชี')
    .max(40, 'ชื่อไอคอนต้องไม่เกิน 40 ตัวอักษร'),
  color: HexColorSchema,
  openingBalance: z
    .number()
    .finite()
    .min(-999999999.99)
    .max(999999999.99)
    .optional(),
});

export const CreateBookDTOSchema = BookFieldsBaseSchema;
export type CreateBookDTO = z.input<typeof CreateBookDTOSchema>;

export const UpdateBookDTOSchema = BookFieldsBaseSchema.partial();
export type UpdateBookDTO = z.input<typeof UpdateBookDTOSchema>;

export function createDefaultBook(now: string = new Date().toISOString()): AccountBook {
  return {
    id: DEFAULT_BOOK_ID,
    name: 'สมุดหลัก',
    icon: 'BookOpen',
    color: '#e8729a',
    openingBalance: 0,
    isDefault: true,
    createdAt: now,
    updatedAt: now,
  };
}

export interface BookPreset {
  name: string;
  icon: string;
  color: string;
}

export const BOOK_PRESETS: readonly BookPreset[] = [
  { name: 'ท่องเที่ยว', icon: 'Plane', color: '#5c85c6' },
  { name: 'ครอบครัว / แฟน', icon: 'Heart', color: '#e8729a' },
  { name: 'งาน / ธุรกิจ', icon: 'Briefcase', color: '#9b85d4' },
  { name: 'สัตว์เลี้ยง', icon: 'PawPrint', color: '#d48a28' },
] as const;
