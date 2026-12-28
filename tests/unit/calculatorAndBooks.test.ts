import { describe, it, expect, beforeEach } from 'vitest';
import ExcelJS from 'exceljs';
import {
  evaluateCalculatorExpression,
  formatCalculatorDisplay,
  getFrequentCategories,
  calculateDailyCumulativeSparkline,
  maskCurrency,
} from '../../src/utils/calculatorUtils';
import {
  AccountBook,
  BOOK_PRESETS,
  DEFAULT_BOOK_ID,
  createDefaultBook,
} from '../../src/types/book';
import { BookRepository } from '../../src/services/storage/BookRepository';
import { TransactionRepository } from '../../src/services/storage/TransactionRepository';
import { CategoryRepository } from '../../src/services/storage/CategoryRepository';
import { StorageService } from '../../src/services/storage/StorageService';
import { BackupRestoreService } from '../../src/services/backup/BackupRestoreService';
import { ExcelExportService } from '../../src/services/excel/ExcelExportService';
import { WorkspaceSnapshotSchema } from '../../src/lib/db/syncSchema';
import { STORAGE_KEYS } from '../../src/constants/storageKeys';
import { DEFAULT_CATEGORIES } from '../../src/constants/defaultCategories';
import { Transaction } from '../../src/types/transaction';

function makeTx(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: '550e8400-e29b-41d4-a716-446655440000',
    type: 'expense',
    amount: 100,
    date: '2026-10-05',
    categoryId: 'cat-exp-food',
    description: 'test',
    bookId: DEFAULT_BOOK_ID,
    createdAt: '2026-10-05T10:00:00.000Z',
    updatedAt: '2026-10-05T10:00:00.000Z',
    ...overrides,
  };
}

describe('calculatorUtils — evaluateCalculatorExpression & formatCalculatorDisplay', () => {
  it('evaluates plain numbers and respects operator precedence (* / before + -)', () => {
    expect(evaluateCalculatorExpression('120')).toEqual({
      value: 120,
      isExpression: false,
    });
    expect(evaluateCalculatorExpression('-45.5')).toEqual({
      value: -45.5,
      isExpression: false,
    });
    expect(evaluateCalculatorExpression('10 + 20 * 3')).toEqual({
      value: 70,
      isExpression: true,
    });
    expect(evaluateCalculatorExpression('(10 + 20) * 3')).toEqual({
      value: 90,
      isExpression: true,
    });
    expect(evaluateCalculatorExpression('100 - 40 / 2 + 5')).toEqual({
      value: 85,
      isExpression: true,
    });
  });

  it('supports visual symbols × and ÷, decimals, unary minus, and round2 precision', () => {
    expect(evaluateCalculatorExpression('0.1 + 0.2')).toEqual({
      value: 0.3,
      isExpression: true,
    });
    expect(evaluateCalculatorExpression('100 ÷ 3')).toEqual({
      value: 33.33,
      isExpression: true,
    });
    expect(evaluateCalculatorExpression('45.5 × 2')).toEqual({
      value: 91,
      isExpression: true,
    });
    expect(evaluateCalculatorExpression('10 * -5')).toEqual({
      value: -50,
      isExpression: true,
    });
    expect(evaluateCalculatorExpression('-(12 + 8) ÷ 4')).toEqual({
      value: -5,
      isExpression: true,
    });
    expect(evaluateCalculatorExpression('.5 + .25')).toEqual({
      value: 0.75,
      isExpression: true,
    });
  });

  it('handles trailing operators gracefully while typing without error', () => {
    expect(evaluateCalculatorExpression('120+')).toEqual({
      value: 120,
      isExpression: true,
    });
    expect(evaluateCalculatorExpression('120 + 50 ×')).toEqual({
      value: 170,
      isExpression: true,
    });
    expect(evaluateCalculatorExpression('(10+20)÷')).toEqual({
      value: 30,
      isExpression: true,
    });
    expect(evaluateCalculatorExpression('')).toEqual({
      value: null,
      isExpression: false,
    });
    expect(evaluateCalculatorExpression('   ')).toEqual({
      value: null,
      isExpression: false,
    });
  });

  it('returns clear Thai errors on division by zero, invalid characters, and broken syntax', () => {
    const divZero = evaluateCalculatorExpression('100 / 0');
    expect(divZero.value).toBeNull();
    expect(divZero.isExpression).toBe(true);
    expect(divZero.error).toBe('หารด้วยศูนย์ไม่ได้');

    const divExprZero = evaluateCalculatorExpression('50 ÷ (5 - 5)');
    expect(divExprZero.value).toBeNull();
    expect(divExprZero.error).toBe('หารด้วยศูนย์ไม่ได้');

    const invalidChars = evaluateCalculatorExpression('12 + alert(1)');
    expect(invalidChars.value).toBeNull();
    expect(invalidChars.error).toBeDefined();

    const unmatchedParen = evaluateCalculatorExpression('(10 + 20');
    expect(unmatchedParen.value).toBeNull();
    expect(unmatchedParen.error).toBe('วงเล็บไม่ครบคู่');

    const extraCloseParen = evaluateCalculatorExpression('10 + 20)');
    expect(extraCloseParen.value).toBeNull();
    expect(extraCloseParen.error).toBe('วงเล็บไม่ครบคู่');

    const doubleDot = evaluateCalculatorExpression('12.3.4 + 1');
    expect(doubleDot.value).toBeNull();
    expect(doubleDot.error).toBeDefined();

    const consecutiveOps = evaluateCalculatorExpression('10 +* 5');
    expect(consecutiveOps.value).toBeNull();
    expect(consecutiveOps.error).toBeDefined();
  });

  it('formatCalculatorDisplay replaces * and / with × and ÷ with clean spacing', () => {
    expect(formatCalculatorDisplay('120+50*2/4')).toBe('120 + 50 × 2 ÷ 4');
    expect(formatCalculatorDisplay('-50+100')).toBe('-50 + 100');
    expect(formatCalculatorDisplay('100*(-5)')).toBe('100 × (-5)');
    expect(formatCalculatorDisplay('120+')).toBe('120 +');
    expect(formatCalculatorDisplay('')).toBe('');
  });
});

describe('calculatorUtils — habit & dashboard helpers', () => {
  it('getFrequentCategories ranks by frequency with recency tie-break and falls back cleanly when unused', () => {
    // Fallback when no transactions exist
    const fallback = getFrequentCategories([], DEFAULT_CATEGORIES, 'expense', 4);
    expect(fallback).toHaveLength(4);
    expect(fallback.every((c) => c.type === 'expense')).toBe(true);

    const txs: Transaction[] = [
      // cat-exp-transport: 2 times, latest 2026-10-12
      makeTx({ id: '550e8400-e29b-41d4-a716-446655440001', categoryId: 'cat-exp-transport', date: '2026-10-01' }),
      makeTx({ id: '550e8400-e29b-41d4-a716-446655440002', categoryId: 'cat-exp-transport', date: '2026-10-12' }),
      // cat-exp-food: 3 times, latest 2026-10-08
      makeTx({ id: '550e8400-e29b-41d4-a716-446655440003', categoryId: 'cat-exp-food', date: '2026-10-02' }),
      makeTx({ id: '550e8400-e29b-41d4-a716-446655440004', categoryId: 'cat-exp-food', date: '2026-10-05' }),
      makeTx({ id: '550e8400-e29b-41d4-a716-446655440005', categoryId: 'cat-exp-food', date: '2026-10-08' }),
      // cat-exp-shopping: 2 times, latest 2026-10-20 (beats transport on tie-break!)
      makeTx({ id: '550e8400-e29b-41d4-a716-446655440006', categoryId: 'cat-exp-shopping', date: '2026-10-03' }),
      makeTx({ id: '550e8400-e29b-41d4-a716-446655440007', categoryId: 'cat-exp-shopping', date: '2026-10-20' }),
      // Income tx should be ignored when requesting 'expense'
      makeTx({ id: '550e8400-e29b-41d4-a716-446655440008', type: 'income', categoryId: 'cat-inc-salary', date: '2026-10-25' }),
    ];

    const frequentExpense = getFrequentCategories(txs, DEFAULT_CATEGORIES, 'expense', 8);
    // Returns ONLY used categories (3 used), ranked: food (3), shopping (2, Oct 20), transport (2, Oct 12)
    expect(frequentExpense.map((c) => c.id)).toEqual([
      'cat-exp-food',
      'cat-exp-shopping',
      'cat-exp-transport',
    ]);

    const limited = getFrequentCategories(txs, DEFAULT_CATEGORIES, 'expense', 2);
    expect(limited.map((c) => c.id)).toEqual(['cat-exp-food', 'cat-exp-shopping']);
  });

  it('calculateDailyCumulativeSparkline computes daily cumulative income, expense, and net across the month', () => {
    const txs: Transaction[] = [
      makeTx({ id: '550e8400-e29b-41d4-a716-446655440011', type: 'income', amount: 30000, date: '2026-02-01', categoryId: 'cat-inc-salary' }),
      makeTx({ id: '550e8400-e29b-41d4-a716-446655440012', type: 'expense', amount: 150.25, date: '2026-02-02' }),
      makeTx({ id: '550e8400-e29b-41d4-a716-446655440013', type: 'expense', amount: 49.75, date: '2026-02-02' }),
      // Different month should be ignored
      makeTx({ id: '550e8400-e29b-41d4-a716-446655440014', type: 'expense', amount: 9999, date: '2026-03-01' }),
    ];

    const points = calculateDailyCumulativeSparkline(txs, '2026-02');
    expect(points).toHaveLength(28);
    expect(points[0]).toEqual({
      day: 1,
      date: '2026-02-01',
      income: 30000,
      expense: 0,
      net: 30000,
    });
    expect(points[1]).toEqual({
      day: 2,
      date: '2026-02-02',
      income: 30000,
      expense: 200,
      net: 29800,
    });
    expect(points[27]).toEqual({
      day: 28,
      date: '2026-02-28',
      income: 30000,
      expense: 200,
      net: 29800,
    });

    // Invalid month returns empty array
    expect(calculateDailyCumulativeSparkline(txs, '2026-13')).toEqual([]);
  });

  it('maskCurrency hides formatted values when privacy mode is enabled', () => {
    expect(maskCurrency('฿12,345.00', false)).toBe('฿12,345.00');
    expect(maskCurrency('฿12,345.00', true)).toBe('฿••••');
  });
});

describe('BookRepository, TransactionRepository.reassignBook & Backup v2 / Excel', () => {
  beforeEach(() => {
    StorageService.clear();
    CategoryRepository.initializeDefaults();
  });

  it('always ensures DEFAULT_BOOK_ID is at index 0 and exposes BOOK_PRESETS', () => {
    expect(BOOK_PRESETS).toHaveLength(4);
    const books = BookRepository.getAll();
    expect(books).toHaveLength(1);
    expect(books[0].id).toBe(DEFAULT_BOOK_ID);
    expect(books[0].name).toBe('สมุดหลัก');
    expect(books[0].isDefault).toBe(true);

    // Storage usage report includes BOOKS key
    const report = StorageService.getUsageReport();
    expect(report.breakdown.some((b) => b.key === STORAGE_KEYS.BOOKS)).toBe(true);
  });

  it('supports BookRepository CRUD, rejects duplicate names & default deletion, and reassigns transactions on delete', () => {
    const createRes = BookRepository.create({
      name: 'ท่องเที่ยวญี่ปุ่น',
      icon: 'Plane',
      color: '#5c85c6',
    });
    expect(createRes.success).toBe(true);
    if (!createRes.success) return;
    const tripBookId = createRes.data.id;

    // Reject duplicate name (case-insensitive)
    const dupRes = BookRepository.create({
      name: '  ท่องเที่ยวญี่ปุ่น ',
      icon: 'Plane',
      color: '#5c85c6',
    });
    expect(dupRes.success).toBe(false);

    // Update book
    const updateRes = BookRepository.update(tripBookId, {
      name: 'ทริปโอซาก้า',
      color: '#9b85d4',
    });
    expect(updateRes.success).toBe(true);
    if (updateRes.success) {
      expect(updateRes.data.name).toBe('ทริปโอซาก้า');
      expect(updateRes.data.color).toBe('#9b85d4');
      expect(updateRes.data.isDefault).toBe(false);
    }

    // Reject deleting default book
    const deleteDefaultRes = BookRepository.delete(DEFAULT_BOOK_ID);
    expect(deleteDefaultRes.success).toBe(false);

    // Create transactions in trip book & default book
    const tx1 = TransactionRepository.create({
      type: 'expense',
      amount: 1200,
      date: '2026-10-10',
      categoryId: 'cat-exp-food',
      description: 'ราเมง',
      bookId: tripBookId,
    });
    const tx2 = TransactionRepository.create({
      type: 'expense',
      amount: 3500,
      date: '2026-10-11',
      categoryId: 'cat-exp-transport',
      description: 'JR Pass',
      bookId: tripBookId,
    });
    const txDefault = TransactionRepository.create({
      type: 'expense',
      amount: 80,
      date: '2026-10-12',
      categoryId: 'cat-exp-food',
      description: 'กาแฟ',
    });

    expect(tx1.success && tx2.success && txDefault.success).toBe(true);
    if (!tx1.success || !tx2.success || !txDefault.success) return;
    expect(tx1.data.bookId).toBe(tripBookId);
    expect(txDefault.data.bookId).toBe(DEFAULT_BOOK_ID);

    // Updating description preserves bookId
    const updTx = TransactionRepository.update(tx1.data.id, { description: 'ราเมงข้อสอบ' });
    expect(updTx.success).toBe(true);
    if (updTx.success) {
      expect(updTx.data.bookId).toBe(tripBookId);
    }

    // Delete trip book -> all 2 transactions reassigned to DEFAULT_BOOK_ID, zero lost!
    const delBookRes = BookRepository.delete(tripBookId);
    expect(delBookRes.success).toBe(true);
    if (delBookRes.success) {
      expect(delBookRes.data.reassignedCount).toBe(2);
    }

    expect(BookRepository.getById(tripBookId)).toBeUndefined();
    const allTxs = TransactionRepository.getAll();
    expect(allTxs).toHaveLength(3);
    expect(allTxs.every((t) => t.bookId === DEFAULT_BOOK_ID)).toBe(true);
  });

  it('preserves books and tx.bookId across Backup v2 export/restore round-trip and stays backward compatible with v1', () => {
    const tripRes = BookRepository.create({
      name: 'งาน / ธุรกิจ',
      icon: 'Briefcase',
      color: '#9b85d4',
    });
    expect(tripRes.success).toBe(true);
    if (!tripRes.success) return;
    const bizBook: AccountBook = tripRes.data;

    const txRes = TransactionRepository.create({
      type: 'expense',
      amount: 4500,
      date: '2026-10-15',
      categoryId: 'cat-exp-misc',
      description: 'ค่าโฮสติ้ง',
      bookId: bizBook.id,
    });
    expect(txRes.success).toBe(true);

    // Export v2 backup
    const backup = BackupRestoreService.exportBackup();
    expect(backup.books).toHaveLength(2);
    expect(backup.books?.[0].id).toBe(DEFAULT_BOOK_ID);
    expect(backup.books?.[1].id).toBe(bizBook.id);
    expect(backup.transactions[0].bookId).toBe(bizBook.id);

    // Validate JSON round-trip & restore into clean storage
    const json = JSON.stringify(backup);
    StorageService.clear();

    const parsed = BackupRestoreService.validateAndParseBackup(json);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const restored = BackupRestoreService.restoreBackup(parsed.data);
    expect(restored.success).toBe(true);
    if (restored.success) {
      expect(restored.data.books).toBe(2);
      expect(restored.data.transactions).toBe(1);
    }

    expect(BookRepository.getAll().map((b) => b.name)).toEqual(['สมุดหลัก', 'งาน / ธุรกิจ']);
    expect(TransactionRepository.getAll()[0].bookId).toBe(bizBook.id);

    // Verify WorkspaceSnapshotSchema accepts books & tx.bookId
    const snapCheck = WorkspaceSnapshotSchema.safeParse({
      categories: CategoryRepository.getAll(),
      books: BookRepository.getAll(),
      transactions: TransactionRepository.getAll(),
      budgets: [],
      savingsGoals: [],
      debts: [],
      plannerTasks: [],
      recurringTransactions: [],
      salaryPlan: {
        baseSalary: 30000,
        preset: '50_30_20',
        needsPercentage: 50,
        debtPercentage: 0,
        wantsPercentage: 30,
        savingsPercentage: 20,
      },
      sensorySettings: {
        soundEnabled: true,
        hapticEnabled: true,
        tiltEnabled: true,
        volume: 0.5,
      },
      theme: 'light',
    });
    expect(snapCheck.success).toBe(true);

    // Backward compatibility: older backup without books resets books cleanly to default book
    const legacyBackupJson = JSON.stringify({
      version: 1,
      appName: 'CPK Finance',
      exportedAt: '2026-06-01T00:00:00.000Z',
      categories: DEFAULT_CATEGORIES,
      transactions: [makeTx({ bookId: undefined })],
    });
    const parsedLegacy = BackupRestoreService.validateAndParseBackup(legacyBackupJson);
    expect(parsedLegacy.success).toBe(true);
    if (!parsedLegacy.success) return;

    const restoredLegacy = BackupRestoreService.restoreBackup(parsedLegacy.data);
    expect(restoredLegacy.success).toBe(true);
    expect(BookRepository.getAll()).toHaveLength(1);
    expect(BookRepository.getAll()[0].id).toBe(DEFAULT_BOOK_ID);
  });

  it('ExcelExportService includes สมุดบัญชี column on รายการธุรกรรม sheet cleanly', async () => {
    const defaultBook = createDefaultBook();
    const tripBook: AccountBook = {
      id: 'book-trip',
      name: 'ท่องเที่ยว',
      icon: 'Plane',
      color: '#5c85c6',
      isDefault: false,
      createdAt: '2026-10-01T00:00:00.000Z',
      updatedAt: '2026-10-01T00:00:00.000Z',
    };

    const txs: Transaction[] = [
      makeTx({
        id: '550e8400-e29b-41d4-a716-446655440099',
        amount: 2500,
        description: 'ค่าโรงแรม',
        bookId: 'book-trip',
      }),
    ];

    const blob = await ExcelExportService.exportToExcel(
      txs,
      DEFAULT_CATEGORIES,
      { periodLabel: 'ทั้งหมด' },
      { books: [defaultBook, tripBook] }
    );
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await blob.arrayBuffer());

    const txSheet = wb.getWorksheet('รายการธุรกรรม')!;
    expect(txSheet.getRow(3).getCell(7).value).toBe('สมุดบัญชี');
    expect(txSheet.getRow(4).getCell(7).value).toBe('ท่องเที่ยว');
  });
});
