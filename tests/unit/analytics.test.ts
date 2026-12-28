import { describe, it, expect } from 'vitest';
import { AnalyticsEngine } from '../../src/services/analytics/AnalyticsEngine';
import { buildCombinedFlowBreakdown } from '../../src/components/dashboard/UnifiedChartsCard';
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
      amount: 1500.5,
      date: '2026-10-10',
      categoryId: 'cat-exp-food',
      description: 'อาหาร',
      createdAt: '2026-10-10T08:00:00Z',
      updatedAt: '2026-10-10T08:00:00Z',
    },
  ];

  it('round2 should handle positive, negative, and -0 without rounding bias', () => {
    expect(AnalyticsEngine.round2(1.005)).toBe(1.01);
    expect(AnalyticsEngine.round2(-1.005)).toBe(-1.01);
    expect(Object.is(AnalyticsEngine.round2(-0.0001), 0)).toBe(true);
  });

  it('calculateSummary should compute correct totals and net balance', () => {
    const summary = AnalyticsEngine.calculateSummary(sampleTransactions);

    expect(summary.totalIncome).toBe(55000);
    expect(summary.totalExpense).toBe(16500.5);
    expect(summary.netBalance).toBe(38499.5);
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
    const simpleTxs: Transaction[] = [
      sampleTransactions[2], // 15,000 housing
      { ...sampleTransactions[3], amount: 5000 }, // 5,000 food
    ];

    const breakdown = AnalyticsEngine.calculateCategoryBreakdown(
      simpleTxs,
      DEFAULT_CATEGORIES,
      'expense'
    );

    expect(breakdown).toHaveLength(2);
    expect(breakdown[0].categoryName).toBe('ที่อยู่อาศัย/ค่าน้ำค่าไฟ');
    expect(breakdown[0].totalAmount).toBe(15000);
    expect(breakdown[0].percentage).toBe(75);

    expect(breakdown[1].categoryName).toBe('อาหารและเครื่องดื่ม');
    expect(breakdown[1].totalAmount).toBe(5000);
    expect(breakdown[1].percentage).toBe(25);
  });

  it('calculateCategoryBreakdown should merge multiple orphaned unknown categoryIds into one unknown entry', () => {
    const txsWithOrphans: Transaction[] = [
      {
        id: 'o1',
        type: 'expense',
        amount: 300,
        date: '2026-10-01',
        categoryId: 'deleted-cat-a',
        description: 'รายการเก่า A',
        createdAt: '2026-10-01T00:00:00Z',
        updatedAt: '2026-10-01T00:00:00Z',
      },
      {
        id: 'o2',
        type: 'expense',
        amount: 700,
        date: '2026-10-02',
        categoryId: 'deleted-cat-b',
        description: 'รายการเก่า B',
        createdAt: '2026-10-02T00:00:00Z',
        updatedAt: '2026-10-02T00:00:00Z',
      },
      {
        id: 'o3',
        type: 'expense',
        amount: 1000,
        date: '2026-10-03',
        categoryId: 'cat-exp-food',
        description: 'ข้าวเที่ยง',
        createdAt: '2026-10-03T00:00:00Z',
        updatedAt: '2026-10-03T00:00:00Z',
      },
    ];

    const breakdown = AnalyticsEngine.calculateCategoryBreakdown(
      txsWithOrphans,
      DEFAULT_CATEGORIES,
      'expense'
    );

    expect(breakdown).toHaveLength(2);
    const unknownEntry = breakdown.find((b) => b.categoryId === 'unknown');
    expect(unknownEntry).toBeDefined();
    expect(unknownEntry?.totalAmount).toBe(1000);
    expect(unknownEntry?.transactionCount).toBe(2);
    expect(unknownEntry?.percentage).toBe(50);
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
    expect(filtered).toHaveLength(2);
  });

  it('filterTransactions should search by description, category name, and formatted/raw amounts', () => {
    const byDesc = AnalyticsEngine.filterTransactions(
      sampleTransactions,
      { period: 'all', searchQuery: 'เช่า' },
      DEFAULT_CATEGORIES
    );
    expect(byDesc).toHaveLength(1);
    expect(byDesc[0].description).toBe('ค่าเช่าห้อง');

    const byCommaAmount = AnalyticsEngine.filterTransactions(
      sampleTransactions,
      { period: 'all', searchQuery: '1,500' },
      DEFAULT_CATEGORIES
    );
    expect(byCommaAmount).toHaveLength(1);
    expect(byCommaAmount[0].id).toBe('t4');

    const byDecimalAmount = AnalyticsEngine.filterTransactions(
      sampleTransactions,
      { period: 'all', searchQuery: '1500.50' },
      DEFAULT_CATEGORIES
    );
    expect(byDecimalAmount).toHaveLength(1);
    expect(byDecimalAmount[0].id).toBe('t4');

    const byFormattedDecimal = AnalyticsEngine.filterTransactions(
      sampleTransactions,
      { period: 'all', searchQuery: '1,500.50' },
      DEFAULT_CATEGORIES
    );
    expect(byFormattedDecimal).toHaveLength(1);
    expect(byFormattedDecimal[0].id).toBe('t4');
  });

  it('calculateMonthlyCashflowSeries should return chronological series with Thai short AD labels and true savingsRate', () => {
    const txs: Transaction[] = [
      {
        id: 'm1',
        type: 'income',
        amount: 40000,
        date: '2026-10-25',
        categoryId: 'cat-inc-salary',
        description: 'เงินเดือน ต.ค.',
        createdAt: '2026-10-25T00:00:00Z',
        updatedAt: '2026-10-25T00:00:00Z',
      },
      {
        id: 'm2',
        type: 'expense',
        amount: 30000,
        date: '2026-10-26',
        categoryId: 'cat-exp-housing',
        description: 'ค่าใช้จ่าย ต.ค.',
        createdAt: '2026-10-26T00:00:00Z',
        updatedAt: '2026-10-26T00:00:00Z',
      },
      {
        id: 'm3',
        type: 'income',
        amount: 20000,
        date: '2026-11-25',
        categoryId: 'cat-inc-salary',
        description: 'เงินเดือน พ.ย.',
        createdAt: '2026-11-25T00:00:00Z',
        updatedAt: '2026-11-25T00:00:00Z',
      },
      {
        id: 'm4',
        type: 'expense',
        amount: 25000,
        date: '2026-11-26',
        categoryId: 'cat-exp-shopping',
        description: 'ซื้อของ พ.ย.',
        createdAt: '2026-11-26T00:00:00Z',
        updatedAt: '2026-11-26T00:00:00Z',
      },
      {
        id: 'm5',
        type: 'expense',
        amount: 5000,
        date: '2026-12-02',
        categoryId: 'cat-exp-food',
        description: 'ค่าอาหาร ธ.ค.',
        createdAt: '2026-12-02T00:00:00Z',
        updatedAt: '2026-12-02T00:00:00Z',
      },
    ];

    const series = AnalyticsEngine.calculateMonthlyCashflowSeries(txs, 6, '2026-12');
    expect(series).toHaveLength(6);
    expect(series.map((p) => p.month)).toEqual([
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
    ]);
    expect(series[5].label).toBe('ธ.ค. 2026');
    expect(series[3].label).toBe('ต.ค. 2026');

    // Oct: income 40k, expense 30k -> net 10k, savingsRate 25%
    expect(series[3].net).toBe(10000);
    expect(series[3].savingsRate).toBe(25);

    // Nov: income 20k, expense 25k -> net -5k, true negative savingsRate -25%
    expect(series[4].net).toBe(-5000);
    expect(series[4].savingsRate).toBe(-25);

    // Dec: income 0, expense 5k -> net -5k, savingsRate 0 when income === 0
    expect(series[5].income).toBe(0);
    expect(series[5].expense).toBe(5000);
    expect(series[5].net).toBe(-5000);
    expect(series[5].savingsRate).toBe(0);
  });

  it('getDateRangeForPeriod should calculate local Monday-Sunday week and leap-year month accurately', () => {
    // 2026-10-18 is a Sunday -> Monday should be 2026-10-12, Sunday 2026-10-18
    const sundayRef = new Date(2026, 9, 18, 12, 0, 0);
    expect(AnalyticsEngine.getDateRangeForPeriod('this_week', undefined, undefined, sundayRef)).toEqual({
      start: '2026-10-12',
      end: '2026-10-18',
    });

    // Feb 2024 leap year
    const leapFebRef = new Date(2024, 1, 10, 12, 0, 0);
    expect(AnalyticsEngine.getDateRangeForPeriod('this_month', undefined, undefined, leapFebRef)).toEqual({
      start: '2024-02-01',
      end: '2024-02-29',
    });
  });

  it('formatCurrency should format numbers with commas and 2 decimals', () => {
    expect(AnalyticsEngine.formatCurrency(1234567.89)).toBe('1,234,567.89');
    expect(AnalyticsEngine.formatCurrency(100)).toBe('100.00');
  });

  it('buildCombinedFlowBreakdown should compute combined income/expense ring ratios summing to 100%', () => {
    const inc = [
      {
        categoryId: 'cat-inc-salary',
        categoryName: 'เงินเดือน',
        categoryType: 'income' as const,
        color: '#10B981',
        icon: 'Wallet',
        totalAmount: 2100,
        percentage: 100,
        transactionCount: 2,
      },
    ];
    const exp = [
      {
        categoryId: 'cat-exp-food',
        categoryName: 'อาหารและเครื่องดื่ม',
        categoryType: 'expense' as const,
        color: '#EF4444',
        icon: 'Utensils',
        totalAmount: 100,
        percentage: 100,
        transactionCount: 1,
      },
    ];

    const combined = buildCombinedFlowBreakdown(inc, exp);
    expect(combined.totalIncome).toBe(2100);
    expect(combined.totalExpense).toBe(100);
    expect(combined.totalFlow).toBe(2200);
    expect(combined.netBalance).toBe(2000);
    expect(combined.incomeSharePct + combined.expenseSharePct).toBeCloseTo(100, 1);
    expect(combined.items).toHaveLength(2);
    expect(combined.items[0].flowType).toBe('income');
    expect(combined.items[1].flowType).toBe('expense');
    const sumItemPct = combined.items.reduce((s, it) => s + it.percentage, 0);
    expect(sumItemPct).toBeCloseTo(100, 1);

    const empty = buildCombinedFlowBreakdown([], []);
    expect(empty.totalFlow).toBe(0);
    expect(empty.items).toHaveLength(0);
  });
});
