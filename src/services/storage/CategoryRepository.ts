import { z } from 'zod';
import { Category, CreateCategoryDTO, UpdateCategoryDTO, CategorySchema } from '../../types/category';
import { StorageResult } from '../../types/storage';
import { StorageService } from './StorageService';
import { TransactionRepository } from './TransactionRepository';
import { STORAGE_KEYS } from '../../constants/storageKeys';
import { DEFAULT_CATEGORIES } from '../../constants/defaultCategories';

const CategoryListSchema = z.array(CategorySchema);

export class CategoryRepository {
  private static generateId(): string {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return 'cat-' + Math.random().toString(36).substring(2, 9);
  }

  public static initializeDefaults(): void {
    const existing = StorageService.getItem(STORAGE_KEYS.CATEGORIES, CategoryListSchema);
    if (!existing || existing.length === 0) {
      StorageService.setItem(STORAGE_KEYS.CATEGORIES, DEFAULT_CATEGORIES);
    }
  }

  public static getAll(): Category[] {
    const list = StorageService.getItem(STORAGE_KEYS.CATEGORIES, CategoryListSchema);
    if (!list || list.length === 0) {
      this.initializeDefaults();
      return DEFAULT_CATEGORIES;
    }
    return list;
  }

  public static getById(id: string): Category | undefined {
    const list = this.getAll();
    return list.find((c) => c.id === id);
  }

  public static create(dto: CreateCategoryDTO): StorageResult<Category> {
    const currentList = this.getAll();
    const trimmedName = dto.name.trim();

    // ตรวจสอบชื่อซ้ำในประเภทเดียวกัน (Case-insensitive)
    const isDuplicate = currentList.some(
      (c) => c.type === dto.type && c.name.toLowerCase() === trimmedName.toLowerCase()
    );

    if (isDuplicate) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: `มีหมวดหมู่ชื่อ "${trimmedName}" ในกลุ่ม${dto.type === 'income' ? 'รายรับ' : 'รายจ่าย'}อยู่แล้ว`,
        },
      };
    }

    const newCategory: Category = {
      id: this.generateId(),
      name: trimmedName,
      type: dto.type,
      color: dto.color,
      icon: dto.icon,
      isSystem: false,
      createdAt: new Date().toISOString(),
    };

    const validation = CategorySchema.safeParse(newCategory);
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

    const updatedList = [...currentList, newCategory];
    const saveResult = StorageService.setItem(STORAGE_KEYS.CATEGORIES, updatedList);
    if (!saveResult.success) {
      return saveResult;
    }

    return { success: true, data: newCategory };
  }

  public static update(id: string, dto: UpdateCategoryDTO): StorageResult<Category> {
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

    // หากมีการแก้ไขชื่อ ให้ตรวจสอบชื่อซ้ำ
    if (dto.name) {
      const trimmedName = dto.name.trim();
      const isDuplicate = currentList.some(
        (c) => c.id !== id && c.type === currentItem.type && c.name.toLowerCase() === trimmedName.toLowerCase()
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

    const updatedCategory: Category = {
      ...currentItem,
      name: dto.name ? dto.name.trim() : currentItem.name,
      color: dto.color || currentItem.color,
      icon: dto.icon || currentItem.icon,
    };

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

    currentList[targetIndex] = updatedCategory;
    const saveResult = StorageService.setItem(STORAGE_KEYS.CATEGORIES, currentList);
    if (!saveResult.success) {
      return saveResult;
    }

    return { success: true, data: updatedCategory };
  }

  /**
   * ลบหมวดหมู่ พร้อมระบบตรวจสอบ Category Deletion Guard (US-09)
   */
  public static delete(id: string): StorageResult<boolean> {
    const currentList = this.getAll();
    const target = currentList.find((c) => c.id === id);

    if (!target) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบหมวดหมู่ที่ต้องการลบ',
        },
      };
    }

    // กฎ: ห้ามลบหมวดหมู่ระบบ
    if (target.isSystem) {
      return {
        success: false,
        error: {
          code: 'SYSTEM_CATEGORY_IMMUTABLE',
          message: 'ไม่สามารถลบหมวดหมู่ตั้งต้นของระบบได้',
        },
      };
    }

    // กฎสำคัญ (Category Deletion Guard - US-09): ตรวจสอบว่ามีธุรกรรมผูกอยู่หรือไม่
    const linkedTransactionsCount = TransactionRepository.countByCategoryId(id);
    if (linkedTransactionsCount > 0) {
      return {
        success: false,
        error: {
          code: 'CATEGORY_IN_USE',
          message: `ไม่สามารถลบหมวดหมู่ "${target.name}" ได้ เนื่องจากยังมีรายการธุรกรรมที่ใช้งานอยู่จำนวน ${linkedTransactionsCount} รายการ กรุณาลบหรือย้ายรายการเหล่านั้นก่อน`,
          details: { linkedCount: linkedTransactionsCount },
        },
      };
    }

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
    return StorageService.setItem(STORAGE_KEYS.CATEGORIES, categories);
  }
}
