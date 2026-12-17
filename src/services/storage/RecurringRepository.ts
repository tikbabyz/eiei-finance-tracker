import { z } from 'zod';
import {
  RecurringTransaction,
  RecurringTransactionSchema,
  CreateRecurringTransactionDTO,
  CreateRecurringTransactionDTOSchema,
  UpdateRecurringTransactionDTO,
  UpdateRecurringTransactionDTOSchema,
} from '../../types/recurringTransaction';
import { StorageResult } from '../../types/storage';
import { StorageService } from './StorageService';
import { STORAGE_KEYS } from '../../constants/storageKeys';
import { generateId, round2 } from '../../utils/dateUtils';

const RecurringListSchema = z.array(RecurringTransactionSchema);

export class RecurringRepository {
  public static getAll(): RecurringTransaction[] {
    return StorageService.getCollectionSafe(STORAGE_KEYS.RECURRING, RecurringTransactionSchema);
  }

  public static getById(id: string): RecurringTransaction | undefined {
    return this.getAll().find((r) => r.id === id);
  }

  public static countByCategoryId(categoryId: string): number {
    return this.getAll().filter((r) => r.categoryId === categoryId).length;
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
      id: generateId(),
      name: data.name.trim(),
      type: data.type,
      amount: round2(data.amount),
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

    const fullValidation = RecurringTransactionSchema.safeParse(newRecurring);
    if (!fullValidation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลรายการประจำไม่ผ่านการตรวจสอบ',
          details: fullValidation.error.issues,
        },
      };
    }

    const list = this.getAll();
    list.unshift(fullValidation.data);

    const saveRes = StorageService.setItem(STORAGE_KEYS.RECURRING, list);
    if (!saveRes.success) {
      return saveRes;
    }

    return { success: true, data: fullValidation.data };
  }

  public static update(
    id: string,
    dto: UpdateRecurringTransactionDTO
  ): StorageResult<RecurringTransaction> {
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
    const data = validation.data;

    const updated: RecurringTransaction = {
      ...existing,
      name: data.name !== undefined ? data.name.trim() : existing.name,
      type: data.type !== undefined ? data.type : existing.type,
      amount: data.amount !== undefined ? round2(data.amount) : existing.amount,
      categoryId: data.categoryId !== undefined ? data.categoryId : existing.categoryId,
      frequency: data.frequency !== undefined ? data.frequency : existing.frequency,
      dayOfMonth: data.dayOfMonth !== undefined ? data.dayOfMonth : existing.dayOfMonth,
      dayOfWeek: data.dayOfWeek !== undefined ? data.dayOfWeek : existing.dayOfWeek,
      monthOfYear: data.monthOfYear !== undefined ? data.monthOfYear : existing.monthOfYear,
      startDate: data.startDate !== undefined ? data.startDate : existing.startDate,
      endDate:
        data.endDate === null
          ? undefined
          : data.endDate !== undefined
            ? data.endDate
            : existing.endDate,
      lastProcessedDate:
        data.lastProcessedDate === null
          ? undefined
          : data.lastProcessedDate !== undefined
            ? data.lastProcessedDate
            : existing.lastProcessedDate,
      isActive: data.isActive !== undefined ? data.isActive : existing.isActive,
      updatedAt: new Date().toISOString(),
    };

    const fullValidation = RecurringTransactionSchema.safeParse(updated);
    if (!fullValidation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลการแก้ไขรายการประจำไม่ผ่านการตรวจสอบ (เช่น วันที่สิ้นสุดน้อยกว่าวันที่เริ่มต้น)',
          details: fullValidation.error.issues,
        },
      };
    }

    list[index] = fullValidation.data;
    const saveRes = StorageService.setItem(STORAGE_KEYS.RECURRING, list);
    if (!saveRes.success) {
      return saveRes;
    }

    return { success: true, data: fullValidation.data };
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

  public static bulkSet(items: RecurringTransaction[]): StorageResult<boolean> {
    const validation = RecurringListSchema.safeParse(items);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ชุดข้อมูลรายการประจำไม่ถูกต้อง',
          details: validation.error.issues,
        },
      };
    }

    const normalized = validation.data.map((r) => ({
      ...r,
      amount: round2(r.amount),
    }));

    return StorageService.setItem(STORAGE_KEYS.RECURRING, normalized);
  }
}
