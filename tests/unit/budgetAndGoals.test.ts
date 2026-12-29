import { describe, it, expect, beforeEach } from 'vitest';
import { BudgetRepository } from '../../src/services/storage/BudgetRepository';
import { SavingsGoalRepository } from '../../src/services/storage/SavingsGoalRepository';
import { BackupRestoreService } from '../../src/services/backup/BackupRestoreService';
import { StorageService } from '../../src/services/storage/StorageService';
import { Transaction } from '../../src/types/transaction';
import { Category } from '../../src/types/category';
import { calculateGoalPercent } from '../../src/components/budget/GoalPercentPillBar';
import {
  GOAL_ILLUSTRATION_GROUP_TABS,
  GOAL_ILLUSTRATION_KEYS,
  GOAL_ILLUSTRATION_META,
  hasGoalIllustration,
} from '../../src/components/budget/GoalIllustration';

describe('Budget & Financial Goals (US-15, US-16, US-17, US-18)', () => {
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
      id: 'cat-travel',
      name: 'การเดินทาง',
      type: 'expense',
      color: '#3b82f6',
      icon: 'Car',
      isSystem: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
  ];

  describe('BudgetRepository (US-15, US-16)', () => {
    it('should set and get monthly budget successfully', () => {
      const result = BudgetRepository.setBudget({
        month: '2026-10',
        totalBudget: 20000,
        categoryLimits: [{ categoryId: 'cat-food', limit: 8000 }],
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.month).toBe('2026-10');
        expect(result.data.totalBudget).toBe(20000);
        expect(result.data.categoryLimits).toHaveLength(1);
      }

      const fetched = BudgetRepository.getByMonth('2026-10');
      expect(fetched).toBeDefined();
      expect(fetched?.totalBudget).toBe(20000);
    });

    it('should reject invalid budget data (e.g. negative amount)', () => {
      const result = BudgetRepository.setBudget({
        month: '2026-10',
        totalBudget: -500,
        categoryLimits: [],
      });

      expect(result.success).toBe(false);
    });

    it('should calculate budget summary and alert statuses correctly', () => {
      BudgetRepository.setBudget({
        month: '2026-10',
        totalBudget: 10000,
        categoryLimits: [{ categoryId: 'cat-food', limit: 4000 }],
      });

      const budget = BudgetRepository.getByMonth('2026-10');

      // 1. Safe status (< 75%)
      const safeExpenses: Transaction[] = [
        {
          id: 'tx-1',
          type: 'expense',
          amount: 5000,
          date: '2026-10-05',
          categoryId: 'cat-travel',
          description: 'เติมน้ำมัน',
          createdAt: '2026-10-05T00:00:00.000Z',
          updatedAt: '2026-10-05T00:00:00.000Z',
        },
      ];

      const summarySafe = BudgetRepository.calculateSummary(
        budget,
        safeExpenses,
        sampleCategories,
        '2026-10'
      );

      expect(summarySafe.totalBudget).toBe(10000);
      expect(summarySafe.totalSpent).toBe(5000);
      expect(summarySafe.totalRemaining).toBe(5000);
      expect(summarySafe.overallPercentage).toBe(50);
      expect(summarySafe.overallStatus).toBe('safe');

      // 2. Warning status (75% - 99%)
      const warningExpenses: Transaction[] = [
        ...safeExpenses,
        {
          id: 'tx-2',
          type: 'expense',
          amount: 3000,
          date: '2026-10-10',
          categoryId: 'cat-travel',
          description: 'ซ่อมรถ',
          createdAt: '2026-10-10T00:00:00.000Z',
          updatedAt: '2026-10-10T00:00:00.000Z',
        },
      ];

      const summaryWarning = BudgetRepository.calculateSummary(
        budget,
        warningExpenses,
        sampleCategories,
        '2026-10'
      );
      expect(summaryWarning.overallPercentage).toBe(80);
      expect(summaryWarning.overallStatus).toBe('warning');

      // 3. Danger status (>= 100%) and Category limit check
      const dangerExpenses: Transaction[] = [
        ...warningExpenses,
        {
          id: 'tx-3',
          type: 'expense',
          amount: 5000,
          date: '2026-10-15',
          categoryId: 'cat-food',
          description: 'เลี้ยงอาหาร',
          createdAt: '2026-10-15T00:00:00.000Z',
          updatedAt: '2026-10-15T00:00:00.000Z',
        },
      ];

      const summaryDanger = BudgetRepository.calculateSummary(
        budget,
        dangerExpenses,
        sampleCategories,
        '2026-10'
      );
      expect(summaryDanger.overallPercentage).toBe(130);
      expect(summaryDanger.overallStatus).toBe('danger');
      expect(summaryDanger.totalRemaining).toBe(-3000);

      // Check category limit calculation (cat-food limit 4000, spent 5000)
      const foodStatus = summaryDanger.categories.find((c) => c.categoryId === 'cat-food');
      expect(foodStatus).toBeDefined();
      expect(foodStatus?.spent).toBe(5000);
      expect(foodStatus?.remaining).toBe(-1000);
      expect(foodStatus?.percentage).toBe(125);
      expect(foodStatus?.status).toBe('danger');
    });

    it('should delete a monthly budget', () => {
      BudgetRepository.setBudget({
        month: '2026-10',
        totalBudget: 15000,
        categoryLimits: [],
      });

      expect(BudgetRepository.getByMonth('2026-10')).toBeDefined();
      BudgetRepository.delete('2026-10');
      expect(BudgetRepository.getByMonth('2026-10')).toBeUndefined();
    });
  });

  describe('SavingsGoalRepository (US-17, US-18)', () => {
    it('should create and retrieve savings goals', () => {
      const res = SavingsGoalRepository.create({
        name: 'เงินดาวน์รถ',
        targetAmount: 100000,
        currentAmount: 10000,
        deadline: '2026-12-31',
        icon: '🚗',
        color: '#3b82f6',
      });

      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.name).toBe('เงินดาวน์รถ');
        expect(res.data.targetAmount).toBe(100000);
        expect(res.data.currentAmount).toBe(10000);
      }

      const all = SavingsGoalRepository.getAll();
      expect(all).toHaveLength(1);
      expect(all[0].name).toBe('เงินดาวน์รถ');
    });

    it('should deposit funds into savings goal', () => {
      const res = SavingsGoalRepository.create({
        name: 'กองทุนฉุกเฉิน',
        targetAmount: 50000,
        currentAmount: 5000,
      });

      expect(res.success).toBe(true);
      if (!res.success) return;

      const depRes = SavingsGoalRepository.deposit(res.data.id, 15000);
      expect(depRes.success).toBe(true);
      if (depRes.success) {
        expect(depRes.data.currentAmount).toBe(20000);
      }

      // Rejects invalid deposit amount <= 0
      const invalidDep = SavingsGoalRepository.deposit(res.data.id, -100);
      expect(invalidDep.success).toBe(false);
    });

    it('should withdraw funds from savings goal without going below 0', () => {
      const res = SavingsGoalRepository.create({
        name: 'ทริปญี่ปุ่น',
        targetAmount: 60000,
        currentAmount: 10000,
      });

      expect(res.success).toBe(true);
      if (!res.success) return;

      const withRes = SavingsGoalRepository.withdraw(res.data.id, 4000);
      expect(withRes.success).toBe(true);
      if (withRes.success) {
        expect(withRes.data.currentAmount).toBe(6000);
      }

      // Withdrawing more than current amount clamps to 0
      const overWithRes = SavingsGoalRepository.withdraw(res.data.id, 20000);
      expect(overWithRes.success).toBe(true);
      if (overWithRes.success) {
        expect(overWithRes.data.currentAmount).toBe(0);
      }
    });

    it('should delete savings goal', () => {
      const res = SavingsGoalRepository.create({
        name: 'ซื้อแท็บเล็ต',
        targetAmount: 25000,
      });

      if (!res.success) return;
      expect(SavingsGoalRepository.getAll()).toHaveLength(1);

      SavingsGoalRepository.delete(res.data.id);
      expect(SavingsGoalRepository.getAll()).toHaveLength(0);
    });
  });

  describe('Backup & Restore with Budget and Goals', () => {
    it('should export and restore budgets and savings goals', () => {
      BudgetRepository.setBudget({
        month: '2026-10',
        totalBudget: 25000,
        categoryLimits: [],
      });

      SavingsGoalRepository.create({
        name: 'ซื้อคอนโด',
        targetAmount: 500000,
        currentAmount: 80000,
      });

      const backup = BackupRestoreService.exportBackup([], sampleCategories);
      expect(backup.budgets).toHaveLength(1);
      expect(backup.savingsGoals).toHaveLength(1);

      // Clear storage
      StorageService.clear();
      expect(BudgetRepository.getAll()).toHaveLength(0);
      expect(SavingsGoalRepository.getAll()).toHaveLength(0);

      // Restore
      const restoreRes = BackupRestoreService.restoreBackup(backup);
      expect(restoreRes.success).toBe(true);

      expect(BudgetRepository.getAll()).toHaveLength(1);
      expect(BudgetRepository.getByMonth('2026-10')?.totalBudget).toBe(25000);
      expect(SavingsGoalRepository.getAll()).toHaveLength(1);
      expect(SavingsGoalRepository.getAll()[0].name).toBe('ซื้อคอนโด');
    });
  });

  describe('Saving Goal Pebble UI Helpers (Percent & Illustrations)', () => {
    it('should calculate clamped goal percentages accurately for centered pill bar', () => {
      expect(calculateGoalPercent(0, 10000)).toBe(0);
      expect(calculateGoalPercent(2200, 10000)).toBe(22);
      expect(calculateGoalPercent(5000, 10000)).toBe(50);
      expect(calculateGoalPercent(9400, 10000)).toBe(94);
      expect(calculateGoalPercent(10000, 10000)).toBe(100);
      expect(calculateGoalPercent(15000, 10000)).toBe(100);
      expect(calculateGoalPercent(-500, 10000)).toBe(0);
      expect(calculateGoalPercent(5000, 0)).toBe(0);
    });

    it('should provide custom pastel SVG illustrations for all 36 goal icon presets with bilingual metadata', () => {
      expect(GOAL_ILLUSTRATION_KEYS).toHaveLength(36);
      expect(GOAL_ILLUSTRATION_KEYS).toContain('Car');
      expect(GOAL_ILLUSTRATION_KEYS).toContain('Laptop');
      expect(GOAL_ILLUSTRATION_KEYS).toContain('GraduationCap');
      expect(GOAL_ILLUSTRATION_KEYS).toContain('PiggyBank');
      // New icon packs
      expect(GOAL_ILLUSTRATION_KEYS).toContain('Handbag');
      expect(GOAL_ILLUSTRATION_KEYS).toContain('GoldBar');
      expect(GOAL_ILLUSTRATION_KEYS).toContain('Beach');
      expect(GOAL_ILLUSTRATION_KEYS).toContain('Pet');
      expect(GOAL_ILLUSTRATION_KEYS).toContain('Gamepad');
      expect(GOAL_ILLUSTRATION_KEYS).toContain('Ticket');
      expect(hasGoalIllustration('Car')).toBe(true);
      expect(hasGoalIllustration('Handbag')).toBe(true);
      expect(hasGoalIllustration('GoldBar')).toBe(true);
      expect(hasGoalIllustration('Beach')).toBe(true);
      expect(hasGoalIllustration('UnknownIcon')).toBe(false);

      expect(GOAL_ILLUSTRATION_GROUP_TABS.length).toBeGreaterThanOrEqual(4);
      for (const key of GOAL_ILLUSTRATION_KEYS) {
        const meta = GOAL_ILLUSTRATION_META[key];
        expect(meta).toBeDefined();
        expect(meta.labelTh.trim().length).toBeGreaterThan(0);
        expect(meta.labelEn.trim().length).toBeGreaterThan(0);
      }
    });
  });
});
