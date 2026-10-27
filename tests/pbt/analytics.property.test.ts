import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { AnalyticsEngine } from '../../src/services/analytics/AnalyticsEngine';
import { Transaction, TransactionType } from '../../src/types/transaction';
import { DEFAULT_CATEGORIES } from '../../src/constants/defaultCategories';

describe('AnalyticsEngine Property-Based Testing (PBT)', () => {
  // Arbitrary สำหรับ Transaction
  const arbitraryTransaction = fc.record({
    id: fc.uuid(),
    type: fc.constantFrom<TransactionType>('income', 'expense'),
    amount: fc.integer({ min: 1, max: 100000000 }).map((cents) => cents / 100),
    date: fc.integer({ min: 1, max: 28 }).map((d) => `2026-10-${d.toString().padStart(2, '0')}`),
    categoryId: fc.constantFrom(...DEFAULT_CATEGORIES.map((c) => c.id)),
    description: fc.string({ maxLength: 100 }),
    createdAt: fc.constant(new Date().toISOString()),
    updatedAt: fc.constant(new Date().toISOString()),
  });

  const arbitraryTransactionsList = fc.array(arbitraryTransaction, { maxLength: 200 });

  it('Invariant 1: Net Balance must strictly equal Total Income minus Total Expense for any random transaction dataset', () => {
    fc.assert(
      fc.property(arbitraryTransactionsList, (transactions: Transaction[]) => {
        const summary = AnalyticsEngine.calculateSummary(transactions);

        // คำนวณแบบอิสระ
        let manualIncome = 0;
        let manualExpense = 0;
        for (const t of transactions) {
          if (t.type === 'income') manualIncome += t.amount;
          if (t.type === 'expense') manualExpense += t.amount;
        }

        const expectedNet = AnalyticsEngine.round2(AnalyticsEngine.round2(manualIncome) - AnalyticsEngine.round2(manualExpense));

        expect(summary.totalIncome).toBe(AnalyticsEngine.round2(manualIncome));
        expect(summary.totalExpense).toBe(AnalyticsEngine.round2(manualExpense));
        expect(summary.netBalance).toBe(expectedNet);
        expect(summary.transactionCount).toBe(transactions.length);
        expect(summary.incomeCount + summary.expenseCount).toBe(transactions.length);
      }),
      { numRuns: 100 }
    );
  });

  it('Invariant 2: The sum of category breakdown amounts must strictly equal total expense', () => {
    fc.assert(
      fc.property(arbitraryTransactionsList, (transactions: Transaction[]) => {
        const summary = AnalyticsEngine.calculateSummary(transactions);
        const breakdown = AnalyticsEngine.calculateCategoryBreakdown(transactions, DEFAULT_CATEGORIES, 'expense');

        const breakdownSum = breakdown.reduce((acc, item) => acc + item.totalAmount, 0);

        expect(AnalyticsEngine.round2(breakdownSum)).toBe(summary.totalExpense);
      }),
      { numRuns: 100 }
    );
  });
});
