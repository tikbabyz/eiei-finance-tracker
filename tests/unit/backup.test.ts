import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BackupRestoreService } from '../../src/services/backup/BackupRestoreService';
import { TransactionRepository } from '../../src/services/storage/TransactionRepository';
import { CategoryRepository } from '../../src/services/storage/CategoryRepository';
import { DebtRepository } from '../../src/services/storage/DebtRepository';
import { PlannerTaskRepository } from '../../src/services/storage/PlannerTaskRepository';
import { RecurringRepository } from '../../src/services/storage/RecurringRepository';
import { SalaryPlanRepository } from '../../src/services/storage/SalaryPlanRepository';
import { StorageService } from '../../src/services/storage/StorageService';
import { Transaction } from '../../src/types/transaction';
import { Category } from '../../src/types/category';
import { DebtItem } from '../../src/types/debt';
import { PlannerTask } from '../../src/types/planner';
import { RecurringTransaction } from '../../src/types/recurringTransaction';
import { STORAGE_KEYS } from '../../src/constants/storageKeys';

describe('BackupRestoreService v2 & v1 Compatibility (US-12)', () => {
  beforeEach(() => {
    StorageService.clear();
    CategoryRepository.initializeDefaults();
  });

  const sampleTrans: Transaction[] = [
    {
      id: '550e8400-e29b-41d4-a716-446655440000',
      type: 'income',
      amount: 45000,
      date: '2026-10-01',
      categoryId: 'cat-inc-salary',
      description: 'เงินเดือน',
      createdAt: '2026-10-01T00:00:00.000Z',
      updatedAt: '2026-10-01T00:00:00.000Z',
    },
  ];

  const sampleCats: Category[] = [
    {
      id: 'cat-inc-salary',
      name: 'เงินเดือน',
      type: 'income',
      color: '#10B981',
      icon: 'Wallet',
      isSystem: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
  ];

  const sampleDebts: DebtItem[] = [
    {
      id: 'debt-1',
      name: 'ผ่อนมือถือ 0%',
      debtType: 'installment_0',
      paymentMode: 'fixed',
      monthlySchedule: [],
      totalAmount: 30000,
      remainingBalance: 15000,
      interestRateAPR: 0,
      monthlyPayment: 3000,
      dueDayOfMonth: 15,
      remainingMonths: 5,
      totalMonths: 10,
      isZeroPercent: true,
      isActive: true,
      createdAt: '2026-05-01T00:00:00.000Z',
      updatedAt: '2026-10-01T00:00:00.000Z',
    },
    {
      id: 'debt-bnpl-1',
      name: 'SPayLater ธ.ค.-ก.พ.',
      debtType: 'bnpl',
      provider: 'Shopee SPayLater',
      paymentMode: 'variable',
      monthlySchedule: [
        { month: '2026-12', amount: 3450, isPaid: false, note: 'รวม 4 บิล' },
        { month: '2027-01', amount: 1850, isPaid: false },
      ],
      totalAmount: 5300,
      remainingBalance: 5300,
      interestRateAPR: 0,
      monthlyPayment: 3450,
      dueDayOfMonth: 10,
      remainingMonths: 2,
      totalMonths: 2,
      isZeroPercent: true,
      isActive: true,
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
    },
  ];

  const sampleTasks: PlannerTask[] = [
    {
      id: 'task-1',
      title: 'จ่ายค่าไฟประจำเดือน',
      date: '2026-10-20',
      time: '09:00',
      lifeCategory: 'finance',
      priority: 'high',
      isCompleted: false,
      estimatedCost: 1800,
      createdAt: '2026-10-01T00:00:00.000Z',
      updatedAt: '2026-10-01T00:00:00.000Z',
    },
  ];

  const sampleRecurring: RecurringTransaction[] = [
    {
      id: 'rec-1',
      name: 'ค่าเน็ตบ้าน',
      type: 'expense',
      amount: 599,
      categoryId: 'cat-exp-housing',
      frequency: 'monthly',
      dayOfMonth: 10,
      startDate: '2026-01-01',
      isActive: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ];

  it('exportBackup should produce valid v2 schema with CPK Finance metadata and all v2 entities', () => {
    const backup = BackupRestoreService.exportBackup(sampleTrans, sampleCats, [], [], {
      debts: sampleDebts,
      plannerTasks: sampleTasks,
      recurringTransactions: sampleRecurring,
      salaryPlan: {
        baseSalary: 50000,
        preset: '40_30_20_10',
        needsPercentage: 40,
        debtPercentage: 30,
        wantsPercentage: 10,
        savingsPercentage: 20,
      },
      theme: 'dark',
    });

    expect(backup.version).toBe('2.0');
    expect(backup.appName).toBe('CPK Finance');
    expect(backup.metadata.appName).toBe('CPK Finance');
    expect(backup.metadata.version).toBe('2.0');
    expect(backup.metadata.schemaVersion).toBe('2.0.0');
    expect(backup.exportedAt).toBeDefined();
    expect(backup.transactions).toHaveLength(1);
    expect(backup.categories).toHaveLength(1);
    expect(backup.debts).toHaveLength(2);
    expect(backup.plannerTasks).toHaveLength(1);
    expect(backup.recurringTransactions).toHaveLength(1);
    expect(backup.salaryPlan?.preset).toBe('40_30_20_10');
    expect(backup.theme).toBe('dark');
  });

  it('validateAndParseBackup should reject corrupted JSON and invalid schemas', () => {
    expect(BackupRestoreService.validateAndParseBackup('{ corrupted json').success).toBe(false);

    const invalidSchema = JSON.stringify({
      version: 'one',
      transactions: 'not-an-array',
    });
    expect(BackupRestoreService.validateAndParseBackup(invalidSchema).success).toBe(false);
  });

  it('restoreBackup should restore all v2 data atomically and return RestoreSummary counts', () => {
    const backup = BackupRestoreService.exportBackup(sampleTrans, sampleCats, [], [], {
      debts: sampleDebts,
      plannerTasks: sampleTasks,
      recurringTransactions: sampleRecurring,
      salaryPlan: {
        baseSalary: 50000,
        preset: '40_30_20_10',
        needsPercentage: 40,
        debtPercentage: 30,
        wantsPercentage: 10,
        savingsPercentage: 20,
      },
      theme: 'dark',
    });

    StorageService.clear();
    const restoreResult = BackupRestoreService.restoreBackup(backup);

    expect(restoreResult.success).toBe(true);
    if (restoreResult.success) {
      expect(restoreResult.data.transactions).toBe(1);
      expect(restoreResult.data.categories).toBe(1);
      expect(restoreResult.data.debts).toBe(2);
      expect(restoreResult.data.plannerTasks).toBe(1);
      expect(restoreResult.data.recurringTransactions).toBe(1);
      expect(restoreResult.data.hasSalaryPlan).toBe(true);
      expect(restoreResult.data.hasTheme).toBe(true);
    }

    expect(TransactionRepository.getAll()).toHaveLength(1);
    expect(DebtRepository.getAll()).toHaveLength(2);
    const restoredBnpl = DebtRepository.getAll().find((d) => d.id === 'debt-bnpl-1');
    expect(restoredBnpl?.debtType).toBe('bnpl');
    expect(restoredBnpl?.provider).toBe('Shopee SPayLater');
    expect(restoredBnpl?.paymentMode).toBe('variable');
    expect(restoredBnpl?.monthlySchedule).toHaveLength(2);
    expect(PlannerTaskRepository.getAll()).toHaveLength(1);
    expect(RecurringRepository.getAll()).toHaveLength(1);
    expect(SalaryPlanRepository.getSettings().baseSalary).toBe(50000);
    expect(StorageService.getTheme()).toBe('dark');
  });

  it('should maintain v1 backward compatibility and overwrite stale v2 collections with empty arrays', () => {
    // Seed existing v2 data first
    DebtRepository.create({
      name: 'หนี้เดิมที่ต้องถูกล้าง',
      debtType: 'credit_card',
      totalAmount: 10000,
      remainingBalance: 5000,
      interestRateAPR: 16,
      monthlyPayment: 1000,
      dueDayOfMonth: 25,
    });
    PlannerTaskRepository.create({
      title: 'งานเก่า',
      date: '2026-10-10',
    });

    const v1Json = JSON.stringify({
      version: 1,
      appName: 'CPK Income & Expense Tracker',
      exportedAt: '2026-06-01T00:00:00.000Z',
      categories: sampleCats,
      transactions: sampleTrans,
    });

    const parsed = BackupRestoreService.validateAndParseBackup(v1Json);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const restored = BackupRestoreService.restoreBackup(parsed.data);
    expect(restored.success).toBe(true);
    expect(TransactionRepository.getAll()).toHaveLength(1);
    expect(DebtRepository.getAll()).toHaveLength(0);
    expect(PlannerTaskRepository.getAll()).toHaveLength(0);
  });

  it('restoreBackup should rollback ALL keys atomically if writing fails midway', () => {
    // Seed initial state before restore
    TransactionRepository.create({
      type: 'expense',
      amount: 999,
      date: '2026-09-01',
      categoryId: 'cat-exp-food',
      description: 'รายการเดิมก่อนกู้คืน',
    });
    DebtRepository.create({
      name: 'หนี้เดิมต้องอยู่ครบ',
      debtType: 'personal_loan',
      totalAmount: 50000,
      remainingBalance: 40000,
      interestRateAPR: 18,
      monthlyPayment: 2500,
      dueDayOfMonth: 5,
    });
    StorageService.setTheme('dark');

    const incomingBackup = BackupRestoreService.exportBackup(sampleTrans, sampleCats, [], [], {
      debts: sampleDebts,
      plannerTasks: sampleTasks,
      theme: 'light',
    });

    const originalSetItem = StorageService.setItem.bind(StorageService);
    const spy = vi.spyOn(StorageService, 'setItem').mockImplementation((key, value) => {
      // Simulate QuotaExceededError when writing DEBTS (after CATEGORIES and TRANSACTIONS already wrote)
      if (key === STORAGE_KEYS.DEBTS) {
        return {
          success: false,
          error: {
            code: 'QUOTA_EXCEEDED',
            message: 'Simulated storage quota exceeded',
          },
        };
      }
      return originalSetItem(key, value);
    });

    const result = BackupRestoreService.restoreBackup(incomingBackup);
    spy.mockRestore();

    expect(result.success).toBe(false);
    // Verify original transactions, debts, and theme were completely rolled back!
    const storedTxs = TransactionRepository.getAll();
    expect(storedTxs).toHaveLength(1);
    expect(storedTxs[0].description).toBe('รายการเดิมก่อนกู้คืน');
    const storedDebts = DebtRepository.getAll();
    expect(storedDebts).toHaveLength(1);
    expect(storedDebts[0].name).toBe('หนี้เดิมต้องอยู่ครบ');
    expect(StorageService.getTheme()).toBe('dark');
  });
});
