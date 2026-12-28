import { z } from 'zod';
import {
  AccountBook,
  AccountBookSchema,
  CreateBookDTO,
  CreateBookDTOSchema,
  DEFAULT_BOOK_ID,
  UpdateBookDTO,
  UpdateBookDTOSchema,
  createDefaultBook,
} from '../../types/book';
import { StorageResult } from '../../types/storage';
import { STORAGE_KEYS } from '../../constants/storageKeys';
import { generateId, round2 } from '../../utils/dateUtils';
import { StorageService } from './StorageService';
import { TransactionRepository } from './TransactionRepository';

const BooksListSchema = z.array(AccountBookSchema);

function ensureDefaultBookFirst(books: AccountBook[]): AccountBook[] {
  const seen = new Set<string>();
  let defaultBook: AccountBook | null = null;
  const others: AccountBook[] = [];

  for (const book of books) {
    if (seen.has(book.id)) continue;
    seen.add(book.id);

    if (book.id === DEFAULT_BOOK_ID) {
      defaultBook = {
        ...book,
        id: DEFAULT_BOOK_ID,
        isDefault: true,
      };
    } else {
      others.push({
        ...book,
        isDefault: false,
      });
    }
  }

  return [defaultBook ?? createDefaultBook(), ...others];
}

export class BookRepository {
  public static getAll(): AccountBook[] {
    const rawList = StorageService.getCollectionSafe(STORAGE_KEYS.BOOKS, AccountBookSchema);
    const normalized = ensureDefaultBookFirst(rawList);

    if (rawList.length === 0 && StorageService.isAvailable()) {
      StorageService.setItem(STORAGE_KEYS.BOOKS, normalized);
    }

    return normalized;
  }

  public static getById(id: string): AccountBook | undefined {
    return this.getAll().find((book) => book.id === id);
  }

  public static create(dto: CreateBookDTO): StorageResult<AccountBook> {
    const dtoValidation = CreateBookDTOSchema.safeParse(dto);
    if (!dtoValidation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: dtoValidation.error.issues[0]?.message || 'ข้อมูลสมุดบัญชีไม่ถูกต้อง',
          details: dtoValidation.error.issues,
        },
      };
    }

    const currentList = this.getAll();
    const trimmedName = dtoValidation.data.name;

    const isDuplicate = currentList.some(
      (b) => b.name.toLowerCase() === trimmedName.toLowerCase()
    );
    if (isDuplicate) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: `มีสมุดบัญชีชื่อ "${trimmedName}" อยู่แล้ว`,
        },
      };
    }

    const now = new Date().toISOString();
    const newBook: AccountBook = {
      id: `book-${generateId()}`,
      name: trimmedName,
      icon: dtoValidation.data.icon,
      color: dtoValidation.data.color,
      openingBalance: round2(dtoValidation.data.openingBalance ?? 0),
      isDefault: false,
      createdAt: now,
      updatedAt: now,
    };

    const validation = AccountBookSchema.safeParse(newBook);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลสมุดบัญชีไม่ถูกต้อง',
          details: validation.error.issues,
        },
      };
    }

    const updatedList = ensureDefaultBookFirst([...currentList, validation.data]);
    const saveResult = StorageService.setItem(STORAGE_KEYS.BOOKS, updatedList);
    if (!saveResult.success) {
      return saveResult;
    }

    return { success: true, data: validation.data };
  }

  public static update(id: string, dto: UpdateBookDTO): StorageResult<AccountBook> {
    const dtoValidation = UpdateBookDTOSchema.safeParse(dto);
    if (!dtoValidation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: dtoValidation.error.issues[0]?.message || 'ข้อมูลสมุดบัญชีที่แก้ไขไม่ถูกต้อง',
          details: dtoValidation.error.issues,
        },
      };
    }

    const currentList = this.getAll();
    const targetIndex = currentList.findIndex((book) => book.id === id);
    if (targetIndex === -1) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบสมุดบัญชีที่ต้องการแก้ไข',
        },
      };
    }

    const currentItem = currentList[targetIndex];
    const data = dtoValidation.data;

    if (data.name !== undefined) {
      const isDuplicate = currentList.some(
        (b) => b.id !== id && b.name.toLowerCase() === data.name!.toLowerCase()
      );
      if (isDuplicate) {
        return {
          success: false,
          error: {
            code: 'INVALID_DATA',
            message: `มีสมุดบัญชีชื่อ "${data.name}" อยู่แล้ว`,
          },
        };
      }
    }

    const updatedBook: AccountBook = {
      ...currentItem,
      name: data.name ?? currentItem.name,
      icon: data.icon ?? currentItem.icon,
      color: data.color ?? currentItem.color,
      openingBalance:
        data.openingBalance !== undefined
          ? round2(data.openingBalance)
          : round2(currentItem.openingBalance ?? 0),
      isDefault: currentItem.id === DEFAULT_BOOK_ID,
      updatedAt: new Date().toISOString(),
    };

    const validation = AccountBookSchema.safeParse(updatedBook);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลสมุดบัญชีที่แก้ไขไม่ถูกต้อง',
          details: validation.error.issues,
        },
      };
    }

    currentList[targetIndex] = validation.data;
    const normalized = ensureDefaultBookFirst(currentList);
    const saveResult = StorageService.setItem(STORAGE_KEYS.BOOKS, normalized);
    if (!saveResult.success) {
      return saveResult;
    }

    return { success: true, data: validation.data };
  }

  public static delete(id: string): StorageResult<{ reassignedCount: number }> {
    const currentList = this.getAll();
    const target = currentList.find((book) => book.id === id);

    if (!target) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบสมุดบัญชีที่ต้องการลบ',
        },
      };
    }

    if (target.isDefault || target.id === DEFAULT_BOOK_ID) {
      return {
        success: false,
        error: {
          code: 'SYSTEM_CATEGORY_IMMUTABLE',
          message: 'ไม่สามารถลบสมุดหลักของระบบได้',
        },
      };
    }

    // Reassign all linked transactions to DEFAULT_BOOK_ID BEFORE removing the book
    const reassignRes = TransactionRepository.reassignBook(id, DEFAULT_BOOK_ID);
    if (!reassignRes.success) {
      return reassignRes;
    }

    const remaining = ensureDefaultBookFirst(currentList.filter((book) => book.id !== id));
    const saveResult = StorageService.setItem(STORAGE_KEYS.BOOKS, remaining);
    if (!saveResult.success) {
      return saveResult;
    }

    return {
      success: true,
      data: {
        reassignedCount: reassignRes.data,
      },
    };
  }

  public static bulkSet(books: AccountBook[]): StorageResult<AccountBook[]> {
    const validation = BooksListSchema.safeParse(books);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ชุดข้อมูลสมุดบัญชีไม่ถูกต้อง',
          details: validation.error.issues,
        },
      };
    }

    const normalized = ensureDefaultBookFirst(validation.data);
    const saveResult = StorageService.setItem(STORAGE_KEYS.BOOKS, normalized);
    if (!saveResult.success) {
      return saveResult;
    }

    return { success: true, data: normalized };
  }

  public static resetToDefaults(): StorageResult<AccountBook[]> {
    const defaults = [createDefaultBook()];
    const saveResult = StorageService.setItem(STORAGE_KEYS.BOOKS, defaults);
    if (!saveResult.success) {
      return saveResult;
    }

    return { success: true, data: defaults };
  }
}
