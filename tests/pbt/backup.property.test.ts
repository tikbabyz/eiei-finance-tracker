import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { BackupRestoreService } from '../../src/services/backup/BackupRestoreService';
import { Transaction, TransactionType } from '../../src/types/transaction';
import { Category } from '../../src/types/category';
import { DEFAULT_CATEGORIES } from '../../src/constants/defaultCategories';

describe('BackupRestoreService Property-Based Testing (Round-Trip Identity)', () => {
  const arbitraryTransaction = fc.record({
    id: fc.uuid(),
    type: fc.constantFrom<TransactionType>('income', 'expense'),
    amount: fc.integer({ min: 1, max: 100000000 }).map((cents) => cents / 100),
    date: fc.integer({ min: 1, max: 28 }).map((d) => `2026-10-${d.toString().padStart(2, '0')}`),
    categoryId: fc.constantFrom(...DEFAULT_CATEGORIES.map((c) => c.id)),
    description: fc.string({ maxLength: 50 }),
    createdAt: fc.constant(new Date().toISOString()),
    updatedAt: fc.constant(new Date().toISOString()),
  });

  const arbitraryTransactions = fc.array(arbitraryTransaction, { maxLength: 20 });

  it('Round-Trip Property: Export v2 -> JSON Serialization -> Parse & Validate MUST preserve 100% of data structure', () => {
    fc.assert(
      fc.property(arbitraryTransactions, (transactions: Transaction[]) => {
        const categories: Category[] = DEFAULT_CATEGORIES;

        // 1. Export v2
        const backupObject = BackupRestoreService.exportBackup(transactions, categories);

        // 2. Serialize to JSON string
        const jsonString = JSON.stringify(backupObject);

        // 3. Parse & Validate
        const parseResult = BackupRestoreService.validateAndParseBackup(jsonString);

        expect(parseResult.success).toBe(true);
        if (parseResult.success) {
          expect(parseResult.data.transactions).toEqual(transactions);
          expect(parseResult.data.categories).toEqual(categories);
          expect(parseResult.data.version).toBe('2.0');
          expect(parseResult.data.appName).toBe('CPK Finance');
          expect(parseResult.data.metadata?.schemaVersion).toBe('2.0.0');
        }
      }),
      { numRuns: 100 }
    );
  });
});
