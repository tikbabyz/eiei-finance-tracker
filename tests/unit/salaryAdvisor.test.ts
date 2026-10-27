import { describe, it, expect, beforeEach } from 'vitest';
import { SalaryAdvisorEngine } from '../../src/services/analytics/SalaryAdvisorEngine';
import { SalaryPlanRepository } from '../../src/services/storage/SalaryPlanRepository';
import { StorageService } from '../../src/services/storage/StorageService';
import { Transaction } from '../../src/types/transaction';
import { Category } from '../../src/types/category';

describe('SalaryAdvisorEngine & SalaryPlanRepository (US-19, US-20)', () => {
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
      isSystem: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'cat-car',
      name: 'ค่าเดินทางและรถ',
      type: 'expense',
      color: '#3b82f6',
      icon: 'Car',
      isSystem: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'cat-shop',
      name: 'ช้อปปิ้งและของใช้',
      type: 'expense',
      color: '#ec4899',
      icon: 'ShoppingBag',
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
      expect(summary.totalExpenseBudget).toBe(24000); // 15000 + 9000
      expect(summary.totalSavingsBudget).toBe(6000); // 20% of 30,000

      const needsBucket = summary.buckets.find((b) => b.bucketKey === 'needs');
      expect(needsBucket).toBeDefined();
      expect(needsBucket?.percentage).toBe(50);
      expect(needsBucket?.amount).toBe(15000);

      const wantsBucket = summary.buckets.find((b) => b.bucketKey === 'wants');
      expect(wantsBucket).toBeDefined();
      expect(wantsBucket?.percentage).toBe(30);
      expect(wantsBucket?.amount).toBe(9000);

      const savingsBucket = summary.buckets.find((b) => b.bucketKey === 'savings');
      expect(savingsBucket).toBeDefined();
      expect(savingsBucket?.percentage).toBe(20);
      expect(savingsBucket?.amount).toBe(6000);
    });

    it('should accurately calculate 60/20/20 allocation for 45,000 THB salary', () => {
      const summary = SalaryAdvisorEngine.calculateAllocation(
        45000,
        '60_20_20',
        { needs: 60, wants: 20, savings: 20 },
        sampleCategories
      );

      expect(summary.baseSalary).toBe(45000);
      expect(summary.totalExpenseBudget).toBe(36000); // 27000 + 9000
      expect(summary.totalSavingsBudget).toBe(9000);

      const needsBucket = summary.buckets.find((b) => b.bucketKey === 'needs');
      expect(needsBucket?.amount).toBe(27000); // 60% of 45000
    });

    it('should distribute category suggested limits among recognized categories', () => {
      const summary = SalaryAdvisorEngine.calculateAllocation(
        30000,
        '50_30_20',
        { needs: 50, wants: 30, savings: 20 },
        sampleCategories
      );

      const needsBucket = summary.buckets.find((b) => b.bucketKey === 'needs');
      // Needs has cat-food (weight 40) and cat-car (weight 18) -> total 15000:
      // Food gets 10,345, Car gets 4,655 (realistic weighted distribution instead of 50/50 split)
      expect(needsBucket?.suggestedCategories).toHaveLength(2);
      expect(needsBucket?.suggestedCategories[0].suggestedLimit).toBe(10345);
      expect(needsBucket?.suggestedCategories[1].suggestedLimit).toBe(4655);

      const wantsBucket = summary.buckets.find((b) => b.bucketKey === 'wants');
      // Wants has cat-shop (1 category) -> 9000
      expect(wantsBucket?.suggestedCategories).toHaveLength(1);
      expect(wantsBucket?.suggestedCategories[0].suggestedLimit).toBe(9000);
    });
  });

  describe('SalaryAdvisorEngine.calculateAverageMonthlyIncome', () => {
    it('should compute monthly average income from multiple transactions', () => {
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

      // Total income: 35000 (Sep) + 35000 (Oct) = 70,000 across 2 months = 35,000 average
      const avg = SalaryAdvisorEngine.calculateAverageMonthlyIncome(txs);
      expect(avg).toBe(35000);
    });

    it('should return 0 when there are no income transactions', () => {
      const avg = SalaryAdvisorEngine.calculateAverageMonthlyIncome([]);
      expect(avg).toBe(0);
    });
  });

  describe('SalaryPlanRepository', () => {
    it('should return default settings if nothing saved', () => {
      const settings = SalaryPlanRepository.getSettings();
      expect(settings.baseSalary).toBe(30000);
      expect(settings.preset).toBe('50_30_20');
      expect(settings.needsPercentage).toBe(50);
      expect(settings.wantsPercentage).toBe(30);
      expect(settings.savingsPercentage).toBe(20);
    });

    it('should save and retrieve custom salary settings', () => {
      const saveRes = SalaryPlanRepository.saveSettings({
        baseSalary: 55000,
        preset: '60_20_20',
        needsPercentage: 60,
        wantsPercentage: 20,
        savingsPercentage: 20,
      });

      expect(saveRes.success).toBe(true);

      const retrieved = SalaryPlanRepository.getSettings();
      expect(retrieved.baseSalary).toBe(55000);
      expect(retrieved.preset).toBe('60_20_20');
      expect(retrieved.needsPercentage).toBe(60);
    });
  });
});
