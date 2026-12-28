import { z } from 'zod';
import {
  Category,
  CreateCategoryDTO,
  CreateCategorySchema,
  UpdateCategoryDTO,
  UpdateCategorySchema,
  CategorySchema,
} from '../../types/category';
import { StorageErrorCode, StorageResult } from '../../types/storage';
import { StorageService } from './StorageService';
import { TransactionRepository } from './TransactionRepository';
import { BudgetRepository } from './BudgetRepository';
import { RecurringRepository } from './RecurringRepository';
import { STORAGE_KEYS } from '../../constants/storageKeys';
import { DEFAULT_CATEGORIES, inferExpenseCategoryBucket } from '../../constants/defaultCategories';
import { generateId } from '../../utils/dateUtils';

const CategoryListSchema = z.array(CategorySchema);

export interface CategoryDeleteCheck {
  canDelete: boolean;
  reason?: StorageErrorCode;
  message?: string;
  counts: {
    transactions: number;
    budgets: number;
    recurring: number;
  };
}

export class CategoryRepository {
  private static normalizeCategory(cat: Category): Category {
    if (cat.type === 'expense') {
      return {
        ...cat,
        bucket: cat.bucket ?? inferExpenseCategoryBucket(cat),
      };
    }
    return {
      ...cat,
      bucket: undefined,
    };
  }

  public static initializeDefaults(): void {
    const existing = StorageService.getCollectionSafe(STORAGE_KEYS.CATEGORIES, CategorySchema);
    if (existing.length === 0) {
      StorageService.setItem(
        STORAGE_KEYS.CATEGORIES,
        DEFAULT_CATEGORIES.map((c) => ({ ...c }))
      );
    }
  }

  /**
   * Overwrite stored categories with the built-in DEFAULT_CATEGORIES set.
   */
  public static resetToDefaults(): StorageResult<Category[]> {
    const defaults = DEFAULT_CATEGORIES.map((c) => ({ ...c }));
    const saveRes = StorageService.setItem(STORAGE_KEYS.CATEGORIES, defaults);
    if (!saveRes.success) {
      return saveRes;
    }
    return { success: true, data: defaults };
  }

  public static getAll(): Category[] {
    const list = StorageService.getCollectionSafe(STORAGE_KEYS.CATEGORIES, CategorySchema);
    if (list.length === 0) {
      this.initializeDefaults();
      return DEFAULT_CATEGORIES.map((c) => ({ ...c }));
    }

    // Gently seed newly introduced system categories (e.g. Savings & Transfer) without altering existing user data
    const existingIds = new Set(list.map((c) => c.id));
    const missingNewSystem = DEFAULT_CATEGORIES.filter(
      (c) =>
        (c.id === 'cat-exp-savings' ||
          c.id === 'cat-exp-transfer' ||
          c.id === 'cat-inc-transfer') &&
        !existingIds.has(c.id)
    );

    if (missingNewSystem.length > 0) {
      const merged = [...list, ...missingNewSystem.map((c) => ({ ...c }))].map((c) =>
        this.normalizeCategory(c)
      );
      if (StorageService.isAvailable()) {
        StorageService.setItem(STORAGE_KEYS.CATEGORIES, merged);
      }
      return merged;
    }

    return list.map((c) => this.normalizeCategory(c));
  }

  public static getById(id: string): Category | undefined {
    const list = this.getAll();
    return list.find((c) => c.id === id);
  }

  public static create(dto: CreateCategoryDTO): StorageResult<Category> {
    const dtoValidation = CreateCategorySchema.safeParse(dto);
    if (!dtoValidation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลหมวดหมู่ไม่ถูกต้อง',
          details: dtoValidation.error.issues,
        },
      };
    }

    const currentList = this.getAll();
    const trimmedName = dtoValidation.data.name.trim();

    // ตรวจสอบชื่อซ้ำในประเภทเดียวกัน (Case-insensitive)
    const isDuplicate = currentList.some(
      (c) =>
        c.type === dtoValidation.data.type &&
        c.name.toLowerCase() === trimmedName.toLowerCase()
    );

    if (isDuplicate) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: `มีหมวดหมู่ชื่อ "${trimmedName}" ในกลุ่ม${dtoValidation.data.type === 'income' ? 'รายรับ' : 'รายจ่าย'}อยู่แล้ว`,
        },
      };
    }

    const rawCategory: Category = {
      id: generateId(),
      name: trimmedName,
      type: dtoValidation.data.type,
      color: dtoValidation.data.color,
      icon: dtoValidation.data.icon,
      bucket:
        dtoValidation.data.type === 'expense'
          ? dtoValidation.data.bucket ??
            inferExpenseCategoryBucket({
              id: '',
              name: trimmedName,
              type: dtoValidation.data.type,
              icon: dtoValidation.data.icon,
              bucket: dtoValidation.data.bucket,
            })
          : undefined,
      isSystem: false,
      createdAt: new Date().toISOString(),
    };

    const validation = CategorySchema.safeParse(rawCategory);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลหมวดหมู่ไม่ถูกต้อง',
          details: validation.error,
        },
      };
    }

    const updatedList = [...currentList, validation.data];
    const saveResult = StorageService.setItem(STORAGE_KEYS.CATEGORIES, updatedList);
    if (!saveResult.success) {
      return saveResult;
    }

    return { success: true, data: validation.data };
  }

  public static update(id: string, dto: UpdateCategoryDTO): StorageResult<Category> {
    const dtoValidation = UpdateCategorySchema.safeParse(dto);
    if (!dtoValidation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลหมวดหมู่ที่แก้ไขไม่ถูกต้อง',
          details: dtoValidation.error.issues,
        },
      };
    }

    const currentList = this.getAll();
    const targetIndex = currentList.findIndex((c) => c.id === id);

    if (targetIndex === -1) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบหมวดหมู่ที่ต้องการแก้ไข',
        },
      };
    }

    const currentItem = currentList[targetIndex];
    const data = dtoValidation.data;

    // หากมีการแก้ไขชื่อ ให้ตรวจสอบชื่อซ้ำ
    if (data.name) {
      const trimmedName = data.name.trim();
      const isDuplicate = currentList.some(
        (c) =>
          c.id !== id &&
          c.type === currentItem.type &&
          c.name.toLowerCase() === trimmedName.toLowerCase()
      );
      if (isDuplicate) {
        return {
          success: false,
          error: {
            code: 'INVALID_DATA',
            message: `มีหมวดหมู่ชื่อ "${trimmedName}" ในกลุ่ม${currentItem.type === 'income' ? 'รายรับ' : 'รายจ่าย'}อยู่แล้ว`,
          },
        };
      }
    }

    const updatedCategory: Category = this.normalizeCategory({
      ...currentItem,
      name: data.name ? data.name.trim() : currentItem.name,
      color: data.color || currentItem.color,
      icon: data.icon || currentItem.icon,
      bucket: data.bucket !== undefined ? data.bucket : currentItem.bucket,
    });

    const validation = CategorySchema.safeParse(updatedCategory);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลหมวดหมู่ที่แก้ไขไม่ถูกต้อง',
          details: validation.error,
        },
      };
    }

    currentList[targetIndex] = validation.data;
    const saveResult = StorageService.setItem(STORAGE_KEYS.CATEGORIES, currentList);
    if (!saveResult.success) {
      return saveResult;
    }

    return { success: true, data: validation.data };
  }

  /**
   * ตรวจสอบสิทธิ์ก่อนลบหมวดหมู่ (Category Deletion Guard):
   * ตรวจทั้งหมวดหมู่ระบบ, ธุรกรรม, งบประมาณรายหมวด, และรายการประจำ
   */
  public static canDelete(id: string): CategoryDeleteCheck {
    const currentList = this.getAll();
    const target = currentList.find((c) => c.id === id);

    if (!target) {
      return {
        canDelete: false,
        reason: 'NOT_FOUND',
        message: 'ไม่พบหมวดหมู่ที่ต้องการลบ',
        counts: { transactions: 0, budgets: 0, recurring: 0 },
      };
    }

    if (target.isSystem) {
      return {
        canDelete: false,
        reason: 'SYSTEM_CATEGORY_IMMUTABLE',
        message: 'ไม่สามารถลบหมวดหมู่ตั้งต้นของระบบได้',
        counts: { transactions: 0, budgets: 0, recurring: 0 },
      };
    }

    const transactions = TransactionRepository.countByCategoryId(id);
    const budgets = BudgetRepository.countByCategoryId(id);
    const recurring = RecurringRepository.countByCategoryId(id);

    if (transactions > 0 || budgets > 0 || recurring > 0) {
      const reasons: string[] = [];
      if (transactions > 0) reasons.push(`รายการธุรกรรม ${transactions} รายการ`);
      if (budgets > 0) reasons.push(`งบประมาณ ${budgets} เดือน`);
      if (recurring > 0) reasons.push(`รายการประจำ ${recurring} รายการ`);

      return {
        canDelete: false,
        reason: 'CATEGORY_IN_USE',
        message: `ไม่สามารถลบหมวดหมู่ "${target.name}" ได้ เนื่องจากยังถูกใช้งานอยู่ใน${reasons.join(', ')} กรุณาลบหรือย้ายรายการเหล่านั้นก่อน`,
        counts: { transactions, budgets, recurring },
      };
    }

    return {
      canDelete: true,
      counts: { transactions: 0, budgets: 0, recurring: 0 },
    };
  }

  /**
   * ลบหมวดหมู่ พร้อมระบบตรวจสอบ Category Deletion Guard (US-09)
   */
  public static delete(id: string): StorageResult<boolean> {
    const check = this.canDelete(id);
    if (!check.canDelete) {
      return {
        success: false,
        error: {
          code: check.reason || 'UNKNOWN_ERROR',
          message: check.message || 'ไม่สามารถลบหมวดหมู่ได้',
          details: {
            linkedCount:
              check.counts.transactions + check.counts.budgets + check.counts.recurring,
            ...check.counts,
          },
        },
      };
    }

    const currentList = this.getAll();
    const updatedList = currentList.filter((c) => c.id !== id);
    return StorageService.setItem(STORAGE_KEYS.CATEGORIES, updatedList);
  }

  public static bulkSet(categories: Category[]): StorageResult<boolean> {
    const validation = CategoryListSchema.safeParse(categories);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ชุดข้อมูลหมวดหมู่ไม่ถูกต้อง',
          details: validation.error,
        },
      };
    }
    const normalized = validation.data.map((c) => this.normalizeCategory(c));
    return StorageService.setItem(STORAGE_KEYS.CATEGORIES, normalized);
  }
}
