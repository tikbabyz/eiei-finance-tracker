import { describe, it, expect, beforeEach } from 'vitest';
import { TransactionRepository } from '../../src/services/storage/TransactionRepository';
import { CategoryRepository } from '../../src/services/storage/CategoryRepository';
import { BudgetRepository } from '../../src/services/storage/BudgetRepository';
import { RecurringRepository } from '../../src/services/storage/RecurringRepository';
import { DebtRepository } from '../../src/services/storage/DebtRepository';
import { PlannerTaskRepository } from '../../src/services/storage/PlannerTaskRepository';
import { StorageService } from '../../src/services/storage/StorageService';
import { STORAGE_KEYS } from '../../src/constants/storageKeys';

describe('Repositories, Full Category Deletion Guard & Migration', () => {
  beforeEach(() => {
    StorageService.clear();
    CategoryRepository.initializeDefaults();
  });

  it('TransactionRepository should create, retrieve, update, and delete transactions', () => {
    const createResult = TransactionRepository.create({
      type: 'income',
      amount: 25000,
      date: '2026-10-15',
      categoryId: 'cat-inc-salary',
      description: 'เงินเดือนงวดแรก',
    });

    expect(createResult.success).toBe(true);
    if (!createResult.success) return;

    const createdId = createResult.data.id;
    expect(createdId).toBeDefined();

    const all = TransactionRepository.getAll();
    expect(all).toHaveLength(1);
    expect(all[0].amount).toBe(25000);

    const updateResult = TransactionRepository.update(createdId, {
      amount: 28000,
      description: 'เงินเดือนปรับเพิ่ม',
    });
    expect(updateResult.success).toBe(true);
    if (!updateResult.success) return;
    expect(updateResult.data.amount).toBe(28000);
    expect(updateResult.data.description).toBe('เงินเดือนปรับเพิ่ม');

    const deleteResult = TransactionRepository.delete(createdId);
    expect(deleteResult.success).toBe(true);
    expect(TransactionRepository.getAll()).toHaveLength(0);
  });

  it('CategoryRepository should initialize with 14 default categories including cat-exp-debt', () => {
    const categories = CategoryRepository.getAll();
    expect(categories.length).toBeGreaterThanOrEqual(14);
    const debtCat = categories.find((c) => c.id === 'cat-exp-debt');
    expect(debtCat).toBeDefined();
    expect(debtCat?.bucket).toBe('debt');
  });

  it('CategoryRepository should create custom category and prevent duplicate names per type', () => {
    const customResult = CategoryRepository.create({
      name: 'ค่ากาแฟ',
      type: 'expense',
      color: '#78350F',
      icon: 'Coffee',
      bucket: 'wants',
    });

    expect(customResult.success).toBe(true);

    const duplicateResult = CategoryRepository.create({
      name: 'ค่ากาแฟ',
      type: 'expense',
      color: '#B45309',
      icon: 'Coffee',
    });

    expect(duplicateResult.success).toBe(false);
    if (!duplicateResult.success) {
      expect(duplicateResult.error.code).toBe('INVALID_DATA');
      expect(duplicateResult.error.message).toContain('มีหมวดหมู่ชื่อ "ค่ากาแฟ"');
    }
  });

  it('CategoryRepository should reject deletion of system categories', () => {
    const deleteSystemResult = CategoryRepository.delete('cat-exp-food');
    expect(deleteSystemResult.success).toBe(false);
    if (!deleteSystemResult.success) {
      expect(deleteSystemResult.error.code).toBe('SYSTEM_CATEGORY_IMMUTABLE');
    }
  });

  it('CategoryRepository should ENFORCE full Category Deletion Guard across transactions, budgets, and recurring rules', () => {
    const customCat = CategoryRepository.create({
      name: 'อุปกรณ์ไอที',
      type: 'expense',
      color: '#3B82F6',
      icon: 'Laptop',
    });
    expect(customCat.success).toBe(true);
    if (!customCat.success) return;
    const catId = customCat.data.id;

    // 1. Link a transaction, a budget limit, and a recurring rule
    const trans = TransactionRepository.create({
      type: 'expense',
      amount: 1500,
      date: '2026-10-20',
      categoryId: catId,
      description: 'ซื้อเมาส์ไร้สาย',
    });
    const budget = BudgetRepository.setBudget({
      month: '2026-10',
      totalBudget: 20000,
      categoryLimits: [{ categoryId: catId, limit: 3000 }],
    });
    const recurring = RecurringRepository.create({
      name: 'ค่าเช่าคลาวด์',
      type: 'expense',
      amount: 350,
      categoryId: catId,
      frequency: 'monthly',
      dayOfMonth: 15,
      startDate: '2026-01-01',
    });

    expect(trans.success && budget.success && recurring.success).toBe(true);

    // Check canDelete counts all 3 reference types
    const checkAll = CategoryRepository.canDelete(catId);
    expect(checkAll.canDelete).toBe(false);
    expect(checkAll.counts).toEqual({ transactions: 1, budgets: 1, recurring: 1 });

    // Remove transaction -> still blocked by budget + recurring
    if (trans.success) TransactionRepository.delete(trans.data.id);
    const attemptAfterTx = CategoryRepository.delete(catId);
    expect(attemptAfterTx.success).toBe(false);
    if (!attemptAfterTx.success) {
      expect(attemptAfterTx.error.code).toBe('CATEGORY_IN_USE');
      expect(attemptAfterTx.error.message).toContain('งบประมาณ 1 เดือน');
      expect(attemptAfterTx.error.message).toContain('รายการประจำ 1 รายการ');
    }

    // Remove budget -> still blocked by recurring
    BudgetRepository.delete('2026-10');
    expect(CategoryRepository.delete(catId).success).toBe(false);

    // Remove recurring -> NOW deletion succeeds
    if (recurring.success) RecurringRepository.delete(recurring.data.id);
    expect(CategoryRepository.delete(catId).success).toBe(true);
  });

  it('DebtRepository should create, update, recordPayment (auto-closing at 0), and delete debts', () => {
    const createRes = DebtRepository.create({
      name: 'ผ่อนโน้ตบุ๊ก 0%',
      debtType: 'installment_0',
      totalAmount: 24000,
      remainingBalance: 6000,
      interestRateAPR: 15, // Should auto-zero because debtType === 'installment_0'
      monthlyPayment: 3000,
      dueDayOfMonth: 15,
      remainingMonths: 2,
      totalMonths: 8,
    });

    expect(createRes.success).toBe(true);
    if (!createRes.success) return;
    expect(createRes.data.isZeroPercent).toBe(true);
    expect(createRes.data.interestRateAPR).toBe(0);
    expect(createRes.data.isActive).toBe(true);

    // First payment: 3000 -> balance 3000, remainingMonths 1, still active
    const pay1 = DebtRepository.recordPayment(createRes.data.id, 3000);
    expect(pay1.success).toBe(true);
    if (pay1.success) {
      expect(pay1.data.remainingBalance).toBe(3000);
      expect(pay1.data.remainingMonths).toBe(1);
      expect(pay1.data.isActive).toBe(true);
    }

    // Invalid payment <= 0 rejected
    expect(DebtRepository.recordPayment(createRes.data.id, 0).success).toBe(false);

    // Second payment: 3000 -> balance 0, remainingMonths 0, auto-inactive
    const pay2 = DebtRepository.recordPayment(createRes.data.id, 3000);
    expect(pay2.success).toBe(true);
    if (pay2.success) {
      expect(pay2.data.remainingBalance).toBe(0);
      expect(pay2.data.remainingMonths).toBe(0);
      expect(pay2.data.isActive).toBe(false);
    }

    expect(DebtRepository.delete(createRes.data.id).success).toBe(true);
    expect(DebtRepository.getAll()).toHaveLength(0);
  });

  it('PlannerTaskRepository should persist, toggle, move, and delete tasks', () => {
    const createRes = PlannerTaskRepository.create({
      title: 'นัดตรวจสุขภาพประจำปี',
      date: '2026-10-20',
      time: '08:30',
      lifeCategory: 'health',
      priority: 'high',
      estimatedCost: 2500,
    });

    expect(createRes.success).toBe(true);
    if (!createRes.success) return;

    const toggled = PlannerTaskRepository.toggleComplete(createRes.data.id);
    expect(toggled.success).toBe(true);
    if (toggled.success) expect(toggled.data.isCompleted).toBe(true);

    const moved = PlannerTaskRepository.moveToDate(createRes.data.id, '2026-10-21');
    expect(moved.success).toBe(true);
    if (moved.success) expect(moved.data.date).toBe('2026-10-21');

    expect(PlannerTaskRepository.delete(createRes.data.id).success).toBe(true);
    expect(PlannerTaskRepository.getAll()).toHaveLength(0);
  });

  it('StorageService.migrateIfNeeded should idempotently backfill v2 buckets, debt category, and salaryPlan debtPercentage', () => {
    StorageService.clear();
    // Simulate legacy v1 storage (no schema version, categories without bucket, salaryPlan without debtPercentage)
    StorageService.setItem(STORAGE_KEYS.CATEGORIES, [
      {
        id: 'cat-exp-food',
        name: 'อาหารและเครื่องดื่ม',
        type: 'expense',
        color: '#EF4444',
        icon: 'Utensils',
        isSystem: true,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ]);
    StorageService.setItem(STORAGE_KEYS.SALARY_SETTINGS, {
      baseSalary: 35000,
      preset: '50_30_20',
      needsPercentage: 50,
      wantsPercentage: 30,
      savingsPercentage: 20,
    });

    const firstRun = StorageService.migrateIfNeeded();
    expect(firstRun.migrated).toBe(true);
    expect(firstRun.toVersion).toBe('2.0.0');

    const migratedCats = CategoryRepository.getAll();
    expect(migratedCats.find((c) => c.id === 'cat-exp-food')?.bucket).toBe('needs');
    expect(migratedCats.some((c) => c.id === 'cat-exp-debt')).toBe(true);

    // Second run is a no-op (idempotent)
    const secondRun = StorageService.migrateIfNeeded();
    expect(secondRun.migrated).toBe(false);
  });
});
