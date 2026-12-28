import { z } from 'zod';
import {
  Transaction,
  CreateTransactionDTO,
  UpdateTransactionDTO,
  TransactionSchema,
} from '../../types/transaction';
import { StorageResult } from '../../types/storage';
import { DEFAULT_BOOK_ID } from '../../types/book';
import { StorageService } from './StorageService';
import { STORAGE_KEYS } from '../../constants/storageKeys';
import { generateId, round2 } from '../../utils/dateUtils';

const TransactionsListSchema = z.array(TransactionSchema);

export class TransactionRepository {
  public static getAll(): Transaction[] {
    const list = StorageService.getCollectionSafe(STORAGE_KEYS.TRANSACTIONS, TransactionSchema);
    // เรียงตามวันที่ล่าสุดก่อน (Descending) และ createdAt ล่าสุดก่อน
    return [...list].sort((a, b) => {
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
      id: generateId(),
      type: dto.type,
      amount: round2(dto.amount),
      date: dto.date,
      categoryId: dto.categoryId,
      description: (dto.description || '').trim(),
      bookId: dto.bookId?.trim() || DEFAULT_BOOK_ID,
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
    const updatedList = [validation.data, ...currentList];

    const saveResult = StorageService.setItem(STORAGE_KEYS.TRANSACTIONS, updatedList);
    if (!saveResult.success) {
      return saveResult;
    }

    return { success: true, data: validation.data };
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
      amount: dto.amount !== undefined ? round2(dto.amount) : currentItem.amount,
      description:
        dto.description !== undefined ? dto.description.trim() : currentItem.description,
      bookId:
        dto.bookId !== undefined
          ? dto.bookId.trim() || DEFAULT_BOOK_ID
          : currentItem.bookId,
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

    currentList[targetIndex] = validation.data;
    const saveResult = StorageService.setItem(STORAGE_KEYS.TRANSACTIONS, currentList);
    if (!saveResult.success) {
      return saveResult;
    }

    return { success: true, data: validation.data };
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

  public static countByBookId(bookId: string): number {
    const list = this.getAll();
    return list.filter((item) => (item.bookId ?? DEFAULT_BOOK_ID) === bookId).length;
  }

  public static reassignBook(
    fromBookId: string,
    toBookId: string = DEFAULT_BOOK_ID
  ): StorageResult<number> {
    const sourceId = fromBookId.trim();
    const targetId = toBookId.trim() || DEFAULT_BOOK_ID;

    if (!sourceId || sourceId === targetId) {
      return { success: true, data: 0 };
    }

    const currentList = this.getAll();
    const now = new Date().toISOString();
    let reassignedCount = 0;

    const updatedList = currentList.map((item) => {
      const effectiveBookId = item.bookId ?? DEFAULT_BOOK_ID;
      if (effectiveBookId === sourceId) {
        reassignedCount += 1;
        return {
          ...item,
          bookId: targetId,
          updatedAt: now,
        };
      }
      return item;
    });

    if (reassignedCount === 0) {
      return { success: true, data: 0 };
    }

    const saveResult = StorageService.setItem(STORAGE_KEYS.TRANSACTIONS, updatedList);
    if (!saveResult.success) {
      return saveResult;
    }

    return { success: true, data: reassignedCount };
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
    const normalized = validation.data.map((t) => ({
      ...t,
      amount: round2(t.amount),
    }));
    return StorageService.setItem(STORAGE_KEYS.TRANSACTIONS, normalized);
  }
}
