import { describe, it, expect, beforeEach } from 'vitest';
import { SalaryAdvisorEngine } from '../../src/services/analytics/SalaryAdvisorEngine';
import { SalaryPlanRepository } from '../../src/services/storage/SalaryPlanRepository';
import { StorageService } from '../../src/services/storage/StorageService';
import { Transaction } from '../../src/types/transaction';
import { Category } from '../../src/types/category';
import { DebtItem } from '../../src/types/debt';

describe('SalaryAdvisorEngine & SalaryPlanRepository (US-19, US-20, 4-Bucket Upgrade)', () => {
  beforeEach(() => {
    StorageService.clear();
  });

  const sampleCategories: Category[] = [
    {
      id: 'cat-food',
      name: 'อาหารและเครื่องดื่ม',
      type: 'expense',
      color: '#ef4444',
      icon: 'Utensils',
      bucket: 'needs',
      isSystem: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'cat-car',
      name: 'ค่าเดินทางและรถ',
      type: 'expense',
      color: '#3b82f6',
      icon: 'Car',
      bucket: 'needs',
      isSystem: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'cat-debt',
      name: 'ผ่อนชำระ / หนี้สิน',
      type: 'expense',
      color: '#e11d48',
      icon: 'CreditCard',
      bucket: 'debt',
      isSystem: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'cat-shop',
      name: 'ช้อปปิ้งและของใช้',
      type: 'expense',
      color: '#ec4899',
      icon: 'ShoppingBag',
      bucket: 'wants',
      isSystem: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
  ];

  describe('SalaryAdvisorEngine.calculateAllocation', () => {
    it('should accurately calculate 50/30/20 allocation for 30,000 THB salary', () => {
      const summary = SalaryAdvisorEngine.calculateAllocation(
        30000,
        '50_30_20',
        { needs: 50, wants: 30, savings: 20 },
        sampleCategories
      );

      expect(summary.baseSalary).toBe(30000);
      expect(summary.preset).toBe('50_30_20');
      expect(summary.totalExpenseBudget).toBe(24000);
      expect(summary.totalDebtBudget).toBe(0);
      expect(summary.totalSavingsBudget).toBe(6000);

      expect(summary.buckets.find((b) => b.bucketKey === 'needs')?.amount).toBe(15000);
      expect(summary.buckets.find((b) => b.bucketKey === 'debt')?.amount).toBe(0);
      expect(summary.buckets.find((b) => b.bucketKey === 'wants')?.amount).toBe(9000);
      expect(summary.buckets.find((b) => b.bucketKey === 'savings')?.amount).toBe(6000);
    });

    it('should accurately calculate 60/20/20 allocation for 45,000 THB salary', () => {
      const summary = SalaryAdvisorEngine.calculateAllocation(
        45000,
        '60_20_20',
        { needs: 60, wants: 20, savings: 20 },
        sampleCategories
      );

      expect(summary.baseSalary).toBe(45000);
      expect(summary.totalExpenseBudget).toBe(36000);
      expect(summary.totalSavingsBudget).toBe(9000);
      expect(summary.buckets.find((b) => b.bucketKey === 'needs')?.amount).toBe(27000);
    });

    it('should calculate true 4-bucket 40/30/20/10 debt-focused Thai rule accurately', () => {
      const summary = SalaryAdvisorEngine.calculateAllocation(
        40000,
        '40_30_20_10',
        { needs: 40, debt: 30, wants: 10, savings: 20 },
        sampleCategories
      );

      expect(summary.buckets.find((b) => b.bucketKey === 'needs')?.percentage).toBe(40);
      expect(summary.buckets.find((b) => b.bucketKey === 'needs')?.amount).toBe(16000);

      const debtBucket = summary.buckets.find((b) => b.bucketKey === 'debt');
      expect(debtBucket?.percentage).toBe(30);
      expect(debtBucket?.amount).toBe(12000);
      expect(debtBucket?.suggestedCategories).toHaveLength(1);
      expect(debtBucket?.suggestedCategories[0].categoryId).toBe('cat-debt');
      expect(debtBucket?.suggestedCategories[0].suggestedLimit).toBe(12000);

      expect(summary.buckets.find((b) => b.bucketKey === 'wants')?.percentage).toBe(10);
      expect(summary.buckets.find((b) => b.bucketKey === 'wants')?.amount).toBe(4000);

      expect(summary.buckets.find((b) => b.bucketKey === 'savings')?.percentage).toBe(20);
      expect(summary.buckets.find((b) => b.bucketKey === 'savings')?.amount).toBe(8000);

      expect(summary.totalExpenseBudget).toBe(32000); // 16000 + 12000 + 4000
      expect(summary.totalDebtBudget).toBe(12000);
      expect(summary.totalSavingsBudget).toBe(8000);
    });

    it('should prioritize explicit category.bucket over keyword inference and support English keywords', () => {
      const customCats: Category[] = [
        {
          id: 'cat-explicit-wants',
          name: 'อาหารมื้อหรู', // keyword says food(needs), explicit says wants
          type: 'expense',
          color: '#ec4899',
          icon: 'Utensils',
          bucket: 'wants',
          isSystem: false,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'cat-en-debt',
          name: 'Credit Card Loan',
          type: 'expense',
          color: '#e11d48',
          icon: 'Wallet',
          isSystem: false,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'cat-en-needs',
          name: 'Groceries & Rent',
          type: 'expense',
          color: '#3b82f6',
          icon: 'Tag',
          isSystem: false,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ];

      expect(SalaryAdvisorEngine.resolveCategoryBucket(customCats[0])).toBe('wants');
      expect(SalaryAdvisorEngine.resolveCategoryBucket(customCats[1])).toBe('debt');
      expect(SalaryAdvisorEngine.resolveCategoryBucket(customCats[2])).toBe('needs');
    });

    it('should distribute category suggested limits cleanly and NEVER produce negative limits', () => {
      const summary = SalaryAdvisorEngine.calculateAllocation(
        30000,
        '50_30_20',
        { needs: 50, wants: 30, savings: 20 },
        sampleCategories
      );

      const needsBucket = summary.buckets.find((b) => b.bucketKey === 'needs');
      expect(needsBucket?.suggestedCategories).toHaveLength(2);
      expect(needsBucket?.suggestedCategories[0].suggestedLimit).toBe(10345);
      expect(needsBucket?.suggestedCategories[1].suggestedLimit).toBe(4655);

      // Edge case: tiny salary (6 THB -> needs 3 THB) across 10 needs categories
      const manyNeedsCats: Category[] = Array.from({ length: 10 }, (_, idx) => ({
        id: `need-${idx}`,
        name: `จำเป็น ${idx}`,
        type: 'expense',
        color: '#3b82f6',
        icon: 'Tag',
        bucket: 'needs',
        isSystem: false,
        createdAt: '2026-01-01T00:00:00.000Z',
      }));

      const tinySummary = SalaryAdvisorEngine.calculateAllocation(
        6,
        '50_30_20',
        { needs: 50, wants: 30, savings: 20 },
        manyNeedsCats
      );

      const tinyNeeds = tinySummary.buckets.find((b) => b.bucketKey === 'needs')!;
      expect(tinyNeeds.amount).toBe(3);
      expect(tinyNeeds.suggestedCategories.every((s) => s.suggestedLimit >= 0)).toBe(true);
      const sumSuggested = tinyNeeds.suggestedCategories.reduce(
        (sum, s) => sum + s.suggestedLimit,
        0
      );
      expect(sumSuggested).toBe(tinyNeeds.amount);

      // Reconcile non-divisible salary (33,333 THB) to exact baseSalary
      const oddSummary = SalaryAdvisorEngine.calculateAllocation(
        33333,
        'custom',
        { needs: 33, debt: 0, wants: 33, savings: 34 },
        sampleCategories
      );
      const bucketSum = oddSummary.buckets.reduce((s, b) => s + b.amount, 0);
      expect(bucketSum).toBe(33333);
    });

    it('should populate actual-vs-target gap metrics when actualTransactions and debts context is provided', () => {
      const actualTransactions: Transaction[] = [
        {
          id: 'tx-inc',
          type: 'income',
          amount: 40000,
          date: '2026-10-01',
          categoryId: 'cat-inc-salary',
          description: 'เงินเดือน',
          createdAt: '2026-10-01T00:00:00.000Z',
          updatedAt: '2026-10-01T00:00:00.000Z',
        },
        {
          id: 'tx-food',
          type: 'expense',
          amount: 18000,
          date: '2026-10-05',
          categoryId: 'cat-food',
          description: 'อาหารทั้งเดือน',
          createdAt: '2026-10-05T00:00:00.000Z',
          updatedAt: '2026-10-05T00:00:00.000Z',
        },
        {
          id: 'tx-shop',
          type: 'expense',
          amount: 6000,
          date: '2026-10-12',
          categoryId: 'cat-shop',
          description: 'ช้อปปิ้ง',
          createdAt: '2026-10-12T00:00:00.000Z',
          updatedAt: '2026-10-12T00:00:00.000Z',
        },
      ];

      const debts: DebtItem[] = [
        {
          id: 'd1',
          name: 'สินเชื่อรถ',
          debtType: 'auto_loan',
          paymentMode: 'fixed',
          monthlySchedule: [],
          totalAmount: 300000,
          remainingBalance: 200000,
          interestRateAPR: 4.5,
          monthlyPayment: 8000,
          dueDayOfMonth: 25,
          isZeroPercent: false,
          isActive: true,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ];

      const advice = SalaryAdvisorEngine.calculateAllocation(
        40000,
        '40_30_20_10',
        { needs: 40, debt: 30, wants: 10, savings: 20 },
        sampleCategories,
        { actualTransactions, debts, monthStr: '2026-10' }
      );

      const needs = advice.buckets.find((b) => b.bucketKey === 'needs')!;
      expect(needs.actualAmount).toBe(18000);
      expect(needs.varianceAmount).toBe(2000); // 18000 - 16000 overspent by 2000

      const debt = advice.buckets.find((b) => b.bucketKey === 'debt')!;
      expect(debt.actualAmount).toBe(8000); // picks up active debt commitment
      expect(debt.varianceAmount).toBe(-4000); // 8000 - 12000 under limit

      expect(advice.actualTotalExpense).toBe(24000);
      expect(advice.actualSavings).toBe(16000);
      expect(advice.actualSavingsRate).toBe(40);
    });
  });

  describe('SalaryAdvisorEngine.calculateAverageMonthlyIncome', () => {
    it('should compute monthly average income from multiple transactions and ignore empty months', () => {
      const txs: Transaction[] = [
        {
          id: '1',
          type: 'income',
          amount: 30000,
          date: '2026-09-25',
          categoryId: 'salary',
          description: 'เงินเดือน ก.ย.',
          createdAt: '2026-09-25T00:00:00.000Z',
          updatedAt: '2026-09-25T00:00:00.000Z',
        },
        {
          id: '2',
          type: 'income',
          amount: 5000,
          date: '2026-09-28',
          categoryId: 'freelance',
          description: 'ฟรีแลนซ์ ก.ย.',
          createdAt: '2026-09-28T00:00:00.000Z',
          updatedAt: '2026-09-28T00:00:00.000Z',
        },
        {
          id: '3',
          type: 'income',
          amount: 35000,
          date: '2026-10-25',
          categoryId: 'salary',
          description: 'เงินเดือน ต.ค.',
          createdAt: '2026-10-25T00:00:00.000Z',
          updatedAt: '2026-10-25T00:00:00.000Z',
        },
        {
          id: '4',
          type: 'expense',
          amount: 15000,
          date: '2026-10-26',
          categoryId: 'food',
          description: 'ค่าอาหาร',
          createdAt: '2026-10-26T00:00:00.000Z',
          updatedAt: '2026-10-26T00:00:00.000Z',
        },
      ];

      expect(SalaryAdvisorEngine.calculateAverageMonthlyIncome(txs)).toBe(35000);

      // Lookback 6 months ending Dec 2026 ignores empty months Jul/Aug/Nov/Dec by default
      expect(
        SalaryAdvisorEngine.calculateAverageMonthlyIncome(txs, {
          lookbackMonths: 6,
          referenceMonth: '2026-12',
        })
      ).toBe(35000);
    });

    it('should return 0 when there are no income transactions', () => {
      expect(SalaryAdvisorEngine.calculateAverageMonthlyIncome([])).toBe(0);
    });
  });

  describe('SalaryPlanRepository', () => {
    it('should return default settings with baseSalary=0 and debtPercentage=0 if nothing saved', () => {
      const settings = SalaryPlanRepository.getSettings();
      expect(settings.baseSalary).toBe(0);
      expect(settings.preset).toBe('50_30_20');
      expect(settings.needsPercentage).toBe(50);
      expect(settings.debtPercentage).toBe(0);
      expect(settings.wantsPercentage).toBe(30);
      expect(settings.savingsPercentage).toBe(20);
    });

    it('should save and retrieve 4-bucket salary settings', () => {
      const saveRes = SalaryPlanRepository.saveSettings({
        baseSalary: 55000,
        preset: '40_30_20_10',
        needsPercentage: 40,
        debtPercentage: 30,
        wantsPercentage: 10,
        savingsPercentage: 20,
      });

      expect(saveRes.success).toBe(true);

      const retrieved = SalaryPlanRepository.getSettings();
      expect(retrieved.baseSalary).toBe(55000);
      expect(retrieved.preset).toBe('40_30_20_10');
      expect(retrieved.debtPercentage).toBe(30);
    });
  });
});
