import { z } from 'zod';
import { Transaction, CreateTransactionDTO, UpdateTransactionDTO, TransactionSchema } from '../../types/transaction';
import { StorageResult } from '../../types/storage';
import { StorageService } from './StorageService';
import { STORAGE_KEYS } from '../../constants/storageKeys';

const TransactionsListSchema = z.array(TransactionSchema);

export class TransactionRepository {
  private static generateId(): string {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  public static getAll(): Transaction[] {
    const list = StorageService.getItem(STORAGE_KEYS.TRANSACTIONS, TransactionsListSchema);
    if (!list) {
      return [];
    }
    // เรียงตามวันที่ล่าสุดก่อน (Descending) และ createdAt ล่าสุดก่อน
    return list.sort((a, b) => {
      const dateCompare = b.date.localeCompare(a.date);
      if (dateCompare !== 0) return dateCompare;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }

  public static getById(id: string): Transaction | undefined {
    const list = this.getAll();
    return list.find((item) => item.id === id);
  }

  public static create(dto: CreateTransactionDTO): StorageResult<Transaction> {
    const now = new Date().toISOString();
    const newTransaction: Transaction = {
      id: this.generateId(),
      type: dto.type,
      amount: Math.round((dto.amount + Number.EPSILON) * 100) / 100,
      date: dto.date,
      categoryId: dto.categoryId,
      description: (dto.description || '').trim(),
      createdAt: now,
      updatedAt: now,
    };

    const validation = TransactionSchema.safeParse(newTransaction);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลรายการไม่ถูกต้องตามเกณฑ์',
          details: validation.error,
        },
      };
    }

    const currentList = this.getAll();
    const updatedList = [newTransaction, ...currentList];

    const saveResult = StorageService.setItem(STORAGE_KEYS.TRANSACTIONS, updatedList);
    if (!saveResult.success) {
      return saveResult;
    }

    return { success: true, data: newTransaction };
  }

  public static update(id: string, dto: UpdateTransactionDTO): StorageResult<Transaction> {
    const currentList = this.getAll();
    const targetIndex = currentList.findIndex((item) => item.id === id);

    if (targetIndex === -1) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบรายการที่ต้องการแก้ไข',
        },
      };
    }

    const currentItem = currentList[targetIndex];
    const updatedTransaction: Transaction = {
      ...currentItem,
      ...dto,
      amount: dto.amount !== undefined ? Math.round((dto.amount + Number.EPSILON) * 100) / 100 : currentItem.amount,
      description: dto.description !== undefined ? dto.description.trim() : currentItem.description,
      updatedAt: new Date().toISOString(),
    };

    const validation = TransactionSchema.safeParse(updatedTransaction);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลที่แก้ไขไม่ถูกต้องตามเกณฑ์',
          details: validation.error,
        },
      };
    }

    currentList[targetIndex] = updatedTransaction;
    const saveResult = StorageService.setItem(STORAGE_KEYS.TRANSACTIONS, currentList);
    if (!saveResult.success) {
      return saveResult;
    }

    return { success: true, data: updatedTransaction };
  }

  public static delete(id: string): StorageResult<boolean> {
    const currentList = this.getAll();
    const targetIndex = currentList.findIndex((item) => item.id === id);

    if (targetIndex === -1) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบรายการที่ต้องการลบ',
        },
      };
    }

    currentList.splice(targetIndex, 1);
    return StorageService.setItem(STORAGE_KEYS.TRANSACTIONS, currentList);
  }

  public static countByCategoryId(categoryId: string): number {
    const list = this.getAll();
    return list.filter((item) => item.categoryId === categoryId).length;
  }

  public static bulkSet(transactions: Transaction[]): StorageResult<boolean> {
    const validation = TransactionsListSchema.safeParse(transactions);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ชุดข้อมูลธุรกรรมไม่ถูกต้อง',
          details: validation.error,
        },
      };
    }
    return StorageService.setItem(STORAGE_KEYS.TRANSACTIONS, transactions);
  }
}
