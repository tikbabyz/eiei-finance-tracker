import { describe, it, expect, beforeEach } from 'vitest';
import { TransactionRepository } from '../../src/services/storage/TransactionRepository';
import { CategoryRepository } from '../../src/services/storage/CategoryRepository';
import { StorageService } from '../../src/services/storage/StorageService';

describe('Repositories & Category Deletion Guard (US-09)', () => {
  beforeEach(() => {
    StorageService.clear();
    CategoryRepository.initializeDefaults();
  });

  it('TransactionRepository should create, retrieve, update, and delete transactions', () => {
    // 1. Create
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

    // 2. Read
    const all = TransactionRepository.getAll();
    expect(all).toHaveLength(1);
    expect(all[0].amount).toBe(25000);

    // 3. Update
    const updateResult = TransactionRepository.update(createdId, {
      amount: 28000,
      description: 'เงินเดือนปรับเพิ่ม',
    });
    expect(updateResult.success).toBe(true);
    if (!updateResult.success) return;
    expect(updateResult.data.amount).toBe(28000);
    expect(updateResult.data.description).toBe('เงินเดือนปรับเพิ่ม');

    // 4. Delete
    const deleteResult = TransactionRepository.delete(createdId);
    expect(deleteResult.success).toBe(true);
    expect(TransactionRepository.getAll()).toHaveLength(0);
  });

  it('CategoryRepository should initialize with default categories', () => {
    const categories = CategoryRepository.getAll();
    expect(categories.length).toBeGreaterThanOrEqual(13);
  });

  it('CategoryRepository should create custom category and prevent duplicate names per type', () => {
    const customResult = CategoryRepository.create({
      name: 'ค่ากาแฟ',
      type: 'expense',
      color: '#78350F',
      icon: 'Coffee',
    });

    expect(customResult.success).toBe(true);

    // Try to create duplicate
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

  it('CategoryRepository should ENFORCE Category Deletion Guard (US-09) when transactions are linked', () => {
    // 1. Create a custom category
    const customCat = CategoryRepository.create({
      name: 'อุปกรณ์ไอที',
      type: 'expense',
      color: '#3B82F6',
      icon: 'Laptop',
    });
    expect(customCat.success).toBe(true);
    if (!customCat.success) return;
    const catId = customCat.data.id;

    // 2. Create a transaction using this category
    const trans = TransactionRepository.create({
      type: 'expense',
      amount: 1500,
      date: '2026-10-20',
      categoryId: catId,
      description: 'ซื้อเมาส์ไร้สาย',
    });
    expect(trans.success).toBe(true);

    // 3. Attempt to delete category -> MUST BE REJECTED by Category Deletion Guard
    const deleteAttempt = CategoryRepository.delete(catId);
    expect(deleteAttempt.success).toBe(false);
    if (!deleteAttempt.success) {
      expect(deleteAttempt.error.code).toBe('CATEGORY_IN_USE');
      expect(deleteAttempt.error.message).toContain('อุปกรณ์ไอที');
      expect(deleteAttempt.error.message).toContain('1 รายการ');
    }

    // 4. Now delete the transaction
    if (trans.success) {
      TransactionRepository.delete(trans.data.id);
    }

    // 5. Attempt to delete category again -> NOW IT SUCCEEDS!
    const secondDeleteAttempt = CategoryRepository.delete(catId);
    expect(secondDeleteAttempt.success).toBe(true);
  });
});
