import { describe, it, expect, beforeEach } from 'vitest';
import { StorageService } from '../../src/services/storage/StorageService';
import { BookRepository } from '../../src/services/storage/BookRepository';
import { CategoryRepository } from '../../src/services/storage/CategoryRepository';
import { TransactionRepository } from '../../src/services/storage/TransactionRepository';
import { AnalyticsEngine } from '../../src/services/analytics/AnalyticsEngine';
import {
  calculateBookCurrentBalance,
  calculateBookWalletSnapshot,
} from '../../src/services/analytics/WalletBalanceEngine';
import { BackupRestoreService } from '../../src/services/backup/BackupRestoreService';
import { DEFAULT_BOOK_ID } from '../../src/types/book';
import { translateCategoryName } from '../../src/i18n/translations';

describe('Real Money Flow System (Opening Balance, Carryover, Book Transfers, Savings Link)', () => {
  beforeEach(() => {
    StorageService.clear();
  });

  it('persists openingBalance on books (including Main Book) and preserves it in Backup v2', () => {
    const books = BookRepository.getAll();
    expect(books[0].id).toBe(DEFAULT_BOOK_ID);
    expect(books[0].openingBalance).toBe(0);

    const updMain = BookRepository.update(DEFAULT_BOOK_ID, { openingBalance: 15000 });
    expect(updMain.success).toBe(true);
    if (updMain.success) {
      expect(updMain.data.openingBalance).toBe(15000);
    }

    const workRes = BookRepository.create({
      name: 'Work',
      icon: 'Briefcase',
      color: '#5c85c6',
      openingBalance: 5000,
    });
    expect(workRes.success).toBe(true);
    if (!workRes.success) return;
    expect(workRes.data.openingBalance).toBe(5000);

    const backup = BackupRestoreService.exportBackup([], CategoryRepository.getAll());
    StorageService.clear();
    const restoreRes = BackupRestoreService.restoreBackup(backup);
    expect(restoreRes.success).toBe(true);

    const restoredBooks = BookRepository.getAll();
    expect(restoredBooks.find((b) => b.id === DEFAULT_BOOK_ID)?.openingBalance).toBe(15000);
    expect(restoredBooks.find((b) => b.name === 'Work')?.openingBalance).toBe(5000);
  });

  it('carries over prior-month leftover balance automatically into realCumulativeBalance without distorting monthly net', () => {
    BookRepository.update(DEFAULT_BOOK_ID, { openingBalance: 10000 });

    // Previous month (2026-11): +20,000 income, -12,000 expense -> +8,000 surplus
    TransactionRepository.create({
      type: 'income',
      amount: 20000,
      date: '2026-11-25',
      categoryId: 'cat-inc-salary',
      bookId: DEFAULT_BOOK_ID,
      description: 'Salary Nov',
    });
    TransactionRepository.create({
      type: 'expense',
      amount: 12000,
      date: '2026-11-28',
      categoryId: 'cat-exp-food',
      bookId: DEFAULT_BOOK_ID,
      description: 'Expenses Nov',
    });

    // Current month (2026-12): +3,000 income, -1,000 expense -> +2,000 monthly net
    TransactionRepository.create({
      type: 'income',
      amount: 3000,
      date: '2026-12-05',
      categoryId: 'cat-inc-bonus',
      bookId: DEFAULT_BOOK_ID,
      description: 'Bonus Dec',
    });
    TransactionRepository.create({
      type: 'expense',
      amount: 1000,
      date: '2026-12-10',
      categoryId: 'cat-exp-food',
      bookId: DEFAULT_BOOK_ID,
      description: 'Lunch Dec',
    });

    const snap = calculateBookWalletSnapshot(
      TransactionRepository.getAll(),
      BookRepository.getAll(),
      DEFAULT_BOOK_ID,
      '2026-12'
    );

    expect(snap.openingBalance).toBe(10000);
    expect(snap.carryoverFromPrior).toBe(18000); // 10,000 opening + 8,000 Nov surplus
    expect(snap.monthRealIncome).toBe(3000);
    expect(snap.monthRealExpense).toBe(1000);
    expect(snap.monthRealNet).toBe(2000);
    expect(snap.realCumulativeBalance).toBe(20000); // 18,000 carryover + 2,000 Dec net
    expect(snap.previousMonthSurplus).toBe(8000);
  });

  it('transfers money between books with zero income/expense chart inflation and linked delete', () => {
    BookRepository.update(DEFAULT_BOOK_ID, { openingBalance: 10000 });
    const travelRes = BookRepository.create({
      name: 'Travel',
      icon: 'Plane',
      color: '#5c85c6',
      openingBalance: 1000,
    });
    expect(travelRes.success).toBe(true);
    if (!travelRes.success) return;
    const travelBook = travelRes.data;

    // Transfer 3,000 from Main Book -> Travel
    const pairRes = TransactionRepository.createTransferPair({
      fromBookId: DEFAULT_BOOK_ID,
      toBookId: travelBook.id,
      amount: 3000,
      date: '2026-12-15',
      fromDescription: 'โอนไป Travel',
      toDescription: 'รับโอนจาก สมุดหลัก',
    });
    expect(pairRes.success).toBe(true);
    if (!pairRes.success) return;

    const allTx = TransactionRepository.getAll();
    const allBooks = BookRepository.getAll();
    const mainBook = allBooks.find((b) => b.id === DEFAULT_BOOK_ID)!;

    // Individual books reflect transfer accurately
    expect(calculateBookCurrentBalance(allTx, mainBook)).toBe(7000);
    expect(calculateBookCurrentBalance(allTx, travelBook)).toBe(4000);

    // Combined 'all' books total balance stays 11,000 (10,000 + 1,000) and real income/expense stay 0!
    const allSnap = calculateBookWalletSnapshot(allTx, allBooks, 'all', '2026-12');
    expect(allSnap.realCumulativeBalance).toBe(11000);
    expect(allSnap.monthRealIncome).toBe(0);
    expect(allSnap.monthRealExpense).toBe(0);

    // AnalyticsEngine excludes book_transfer legs from income/expense summaries & charts
    const summary = AnalyticsEngine.calculateSummary(allTx);
    expect(summary.totalIncome).toBe(0);
    expect(summary.totalExpense).toBe(0);
    expect(AnalyticsEngine.calculateCategoryBreakdown(allTx, CategoryRepository.getAll(), 'expense')).toHaveLength(0);
    expect(AnalyticsEngine.calculateCategoryBreakdown(allTx, CategoryRepository.getAll(), 'income')).toHaveLength(0);

    // Linked delete: deleting outgoing leg removes incoming leg too
    const delRes = TransactionRepository.delete(pairRes.data.outgoing.id);
    expect(delRes.success).toBe(true);
    expect(TransactionRepository.getAll()).toHaveLength(0);
  });

  it('auto-seeds Savings & Transfer system categories and translates them in English mode', () => {
    const categories = CategoryRepository.getAll();
    const savingsCat = categories.find((c) => c.id === 'cat-exp-savings');
    const transferOutCat = categories.find((c) => c.id === 'cat-exp-transfer');
    const transferInCat = categories.find((c) => c.id === 'cat-inc-transfer');

    expect(savingsCat).toBeDefined();
    expect(savingsCat?.bucket).toBe('savings');
    expect(transferOutCat).toBeDefined();
    expect(transferInCat).toBeDefined();

    expect(translateCategoryName(savingsCat, 'en')).toBe('Savings & Goals');
    expect(translateCategoryName(transferOutCat, 'en')).toBe('Transfer Out');
    expect(translateCategoryName(transferInCat, 'en')).toBe('Transfer In');
  });
});
