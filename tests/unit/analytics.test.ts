import { describe, it, expect } from 'vitest';
import { AnalyticsEngine } from '../../src/services/analytics/AnalyticsEngine';
import { Transaction } from '../../src/types/transaction';
import { DEFAULT_CATEGORIES } from '../../src/constants/defaultCategories';

describe('AnalyticsEngine', () => {
  const sampleTransactions: Transaction[] = [
    {
      id: 't1',
      type: 'income',
      amount: 50000,
      date: '2026-10-01',
      categoryId: 'cat-inc-salary',
      description: 'เงินเดือน',
      createdAt: '2026-10-01T08:00:00Z',
      updatedAt: '2026-10-01T08:00:00Z',
    },
    {
      id: 't2',
      type: 'income',
      amount: 5000,
      date: '2026-10-05',
      categoryId: 'cat-inc-bonus',
      description: 'โบนัสพิเศษ',
      createdAt: '2026-10-05T08:00:00Z',
      updatedAt: '2026-10-05T08:00:00Z',
    },
    {
      id: 't3',
      type: 'expense',
      amount: 15000,
      date: '2026-10-02',
      categoryId: 'cat-exp-housing',
      description: 'ค่าเช่าห้อง',
      createdAt: '2026-10-02T08:00:00Z',
      updatedAt: '2026-10-02T08:00:00Z',
    },
    {
      id: 't4',
      type: 'expense',
      amount: 5000,
      date: '2026-10-10',
      categoryId: 'cat-exp-food',
      description: 'อาหาร',
      createdAt: '2026-10-10T08:00:00Z',
      updatedAt: '2026-10-10T08:00:00Z',
    },
  ];

  it('calculateSummary should compute correct totals and net balance', () => {
    const summary = AnalyticsEngine.calculateSummary(sampleTransactions);

    expect(summary.totalIncome).toBe(55000);
    expect(summary.totalExpense).toBe(20000);
    expect(summary.netBalance).toBe(35000);
    expect(summary.transactionCount).toBe(4);
    expect(summary.incomeCount).toBe(2);
    expect(summary.expenseCount).toBe(2);
  });

  it('calculateSummary should handle empty list', () => {
    const summary = AnalyticsEngine.calculateSummary([]);
    expect(summary.totalIncome).toBe(0);
    expect(summary.totalExpense).toBe(0);
    expect(summary.netBalance).toBe(0);
    expect(summary.transactionCount).toBe(0);
  });

  it('calculateCategoryBreakdown should calculate percentages and total amounts correctly', () => {
    const breakdown = AnalyticsEngine.calculateCategoryBreakdown(
      sampleTransactions,
      DEFAULT_CATEGORIES,
      'expense'
    );

    expect(breakdown).toHaveLength(2);
    // 15,000 / 20,000 = 75%
    expect(breakdown[0].categoryName).toBe('ที่อยู่อาศัย/ค่าน้ำค่าไฟ');
    expect(breakdown[0].totalAmount).toBe(15000);
    expect(breakdown[0].percentage).toBe(75);

    // 5,000 / 20,000 = 25%
    expect(breakdown[1].categoryName).toBe('อาหารและเครื่องดื่ม');
    expect(breakdown[1].totalAmount).toBe(5000);
    expect(breakdown[1].percentage).toBe(25);
  });

  it('filterTransactions should filter by type', () => {
    const incomeOnly = AnalyticsEngine.filterTransactions(
      sampleTransactions,
      { period: 'all', type: 'income' },
      DEFAULT_CATEGORIES
    );
    expect(incomeOnly).toHaveLength(2);
    expect(incomeOnly.every((t) => t.type === 'income')).toBe(true);
  });

  it('filterTransactions should filter by custom date range', () => {
    const filtered = AnalyticsEngine.filterTransactions(
      sampleTransactions,
      {
        period: 'custom',
        startDate: '2026-10-01',
        endDate: '2026-10-03',
      },
      DEFAULT_CATEGORIES
    );
    expect(filtered).toHaveLength(2); // t1 (Oct 1) and t3 (Oct 2)
  });

  it('filterTransactions should search by description and category name', () => {
    const searchResult = AnalyticsEngine.filterTransactions(
      sampleTransactions,
      { period: 'all', searchQuery: 'เช่า' },
      DEFAULT_CATEGORIES
    );
    expect(searchResult).toHaveLength(1);
    expect(searchResult[0].description).toBe('ค่าเช่าห้อง');
  });

  it('formatCurrency should format numbers with commas and 2 decimals', () => {
    expect(AnalyticsEngine.formatCurrency(1234567.89)).toBe('1,234,567.89');
    expect(AnalyticsEngine.formatCurrency(100)).toBe('100.00');
  });
});
