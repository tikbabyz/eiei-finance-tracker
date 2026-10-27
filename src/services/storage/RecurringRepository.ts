import {
  RecurringTransaction,
  CreateRecurringTransactionDTO,
  CreateRecurringTransactionDTOSchema,
  UpdateRecurringTransactionDTO,
  UpdateRecurringTransactionDTOSchema,
} from '../../types/recurringTransaction';
import { StorageResult } from '../../types/storage';
import { StorageService } from './StorageService';
import { STORAGE_KEYS } from '../../constants/storageKeys';

export class RecurringRepository {
  public static getAll(): RecurringTransaction[] {
    const data = StorageService.getItem<RecurringTransaction[]>(STORAGE_KEYS.RECURRING);
    return Array.isArray(data) ? data : [];
  }

  public static getById(id: string): RecurringTransaction | undefined {
    return this.getAll().find((r) => r.id === id);
  }

  public static create(dto: CreateRecurringTransactionDTO): StorageResult<RecurringTransaction> {
    const validation = CreateRecurringTransactionDTOSchema.safeParse(dto);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลรายการประจำไม่ถูกต้อง',
          details: validation.error.issues,
        },
      };
    }

    const data = validation.data;
    const now = new Date().toISOString();
    const newRecurring: RecurringTransaction = {
      id: crypto.randomUUID(),
      name: data.name.trim(),
      type: data.type,
      amount: data.amount,
      categoryId: data.categoryId,
      frequency: data.frequency ?? 'monthly',
      dayOfMonth: data.dayOfMonth,
      dayOfWeek: data.dayOfWeek,
      monthOfYear: data.monthOfYear,
      startDate: data.startDate,
      endDate: data.endDate,
      lastProcessedDate: undefined,
      isActive: data.isActive ?? true,
      createdAt: now,
      updatedAt: now,
    };

    const list = this.getAll();
    list.unshift(newRecurring);

    const saveRes = StorageService.setItem(STORAGE_KEYS.RECURRING, list);
    if (!saveRes.success) {
      return saveRes;
    }

    return { success: true, data: newRecurring };
  }

  public static update(id: string, dto: UpdateRecurringTransactionDTO): StorageResult<RecurringTransaction> {
    const validation = UpdateRecurringTransactionDTOSchema.safeParse(dto);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลการแก้ไขรายการประจำไม่ถูกต้อง',
          details: validation.error.issues,
        },
      };
    }

    const list = this.getAll();
    const index = list.findIndex((r) => r.id === id);
    if (index === -1) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบรายการประจำที่ต้องการแก้ไข',
        },
      };
    }

    const existing = list[index];
    const updated: RecurringTransaction = {
      ...existing,
      ...validation.data,
      name: validation.data.name !== undefined ? validation.data.name.trim() : existing.name,
      updatedAt: new Date().toISOString(),
    };

    list[index] = updated;
    const saveRes = StorageService.setItem(STORAGE_KEYS.RECURRING, list);
    if (!saveRes.success) {
      return saveRes;
    }

    return { success: true, data: updated };
  }

  public static delete(id: string): StorageResult<boolean> {
    const list = this.getAll();
    const filtered = list.filter((r) => r.id !== id);
    if (filtered.length === list.length) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบรายการประจำที่ต้องการลบ',
        },
      };
    }

    const saveRes = StorageService.setItem(STORAGE_KEYS.RECURRING, filtered);
    if (!saveRes.success) {
      return saveRes;
    }

    return { success: true, data: true };
  }

  public static toggleActive(id: string): StorageResult<RecurringTransaction> {
    const recurring = this.getById(id);
    if (!recurring) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบรายการประจำ',
        },
      };
    }

    return this.update(id, { isActive: !recurring.isActive });
  }
}
