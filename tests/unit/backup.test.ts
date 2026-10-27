import { describe, it, expect, beforeEach } from 'vitest';
import { BackupRestoreService } from '../../src/services/backup/BackupRestoreService';
import { TransactionRepository } from '../../src/services/storage/TransactionRepository';
import { CategoryRepository } from '../../src/services/storage/CategoryRepository';
import { StorageService } from '../../src/services/storage/StorageService';
import { Transaction } from '../../src/types/transaction';
import { Category } from '../../src/types/category';

describe('BackupRestoreService (US-12)', () => {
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

  it('exportBackup should produce valid schema with metadata', () => {
    const backup = BackupRestoreService.exportBackup(sampleTrans, sampleCats);

    expect(backup.version).toBe(1);
    expect(backup.appName).toBe('CPK Income & Expense Tracker');
    expect(backup.exportedAt).toBeDefined();
    expect(backup.transactions).toHaveLength(1);
    expect(backup.categories).toHaveLength(1);
  });

  it('validateAndParseBackup should reject corrupted JSON', () => {
    const result = BackupRestoreService.validateAndParseBackup('{ corrupted json');
    expect(result.success).toBe(false);
  });

  it('validateAndParseBackup should reject invalid schema structures', () => {
    const invalidSchema = JSON.stringify({
      version: 'one', // should be number
      transactions: 'not-an-array',
    });
    const result = BackupRestoreService.validateAndParseBackup(invalidSchema);
    expect(result.success).toBe(false);
  });

  it('restoreBackup should restore data into storage atomically', () => {
    const backup = BackupRestoreService.exportBackup(sampleTrans, sampleCats);
    const restoreResult = BackupRestoreService.restoreBackup(backup);

    expect(restoreResult.success).toBe(true);

    const storedTrans = TransactionRepository.getAll();
    expect(storedTrans).toHaveLength(1);
    expect(storedTrans[0].id).toBe('550e8400-e29b-41d4-a716-446655440000');
  });
});
