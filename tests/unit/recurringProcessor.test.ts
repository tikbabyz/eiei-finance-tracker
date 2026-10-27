import { describe, it, expect, beforeEach } from 'vitest';
import { RecurringProcessor } from '../../src/services/recurring/RecurringProcessor';
import { RecurringTransaction } from '../../src/types/recurringTransaction';
import { RecurringRepository } from '../../src/services/storage/RecurringRepository';
import { StorageService } from '../../src/services/storage/StorageService';
import { STORAGE_KEYS } from '../../src/constants/storageKeys';

describe('RecurringProcessor & RecurringRepository (US-22)', () => {
  beforeEach(() => {
    StorageService.removeItem(STORAGE_KEYS.RECURRING);
  });

  const baseRecurring: RecurringTransaction = {
    id: 'rec-1',
    name: 'เงินเดือน',
    type: 'income',
    amount: 35000,
    categoryId: 'cat-salary',
    frequency: 'monthly',
    dayOfMonth: 25,
    startDate: '2026-01-01',
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  describe('RecurringProcessor.isDue', () => {
    it('should be due on or after target day of month if not yet processed this month', () => {
      // วันที่ 25 ต.ค. 2026
      expect(RecurringProcessor.isDue(baseRecurring, '2026-10-25')).toBe(true);
      // วันที่ 27 ต.ค. 2026 (เลยมาแล้วก็ยังต้องประมวลผล)
      expect(RecurringProcessor.isDue(baseRecurring, '2026-10-27')).toBe(true);
    });

    it('should NOT be due before target day of month', () => {
      // วันที่ 24 ต.ค. (ยังไม่ถึงวันที่ 25)
      expect(RecurringProcessor.isDue(baseRecurring, '2026-10-24')).toBe(false);
    });

    it('should NOT be due if already processed this month (Idempotency)', () => {
      const processed: RecurringTransaction = {
        ...baseRecurring,
        lastProcessedDate: '2026-10-25',
      };
      // วันที่ 27 ต.ค. แต่ได้ทำไปแล้วเมื่อวันที่ 25 ต.ค. ของเดือนนี้
      expect(RecurringProcessor.isDue(processed, '2026-10-27')).toBe(false);
    });

    it('should NOT be due if inactive', () => {
      const inactive: RecurringTransaction = {
        ...baseRecurring,
        isActive: false,
      };
      expect(RecurringProcessor.isDue(inactive, '2026-10-27')).toBe(false);
    });

    it('should NOT be due if outside startDate / endDate range', () => {
      const futureStart: RecurringTransaction = {
        ...baseRecurring,
        startDate: '2026-11-01',
      };
      expect(RecurringProcessor.isDue(futureStart, '2026-10-27')).toBe(false);

      const pastEnd: RecurringTransaction = {
        ...baseRecurring,
        endDate: '2026-09-30',
      };
      expect(RecurringProcessor.isDue(pastEnd, '2026-10-27')).toBe(false);
    });

    it('should handle daily frequency correctly', () => {
      const dailyRec: RecurringTransaction = {
        ...baseRecurring,
        frequency: 'daily',
        lastProcessedDate: '2026-10-26',
      };
      expect(RecurringProcessor.isDue(dailyRec, '2026-10-27')).toBe(true);
      expect(RecurringProcessor.isDue(dailyRec, '2026-10-26')).toBe(false);
    });
  });

  describe('RecurringProcessor.processDueRecurring', () => {
    it('should generate transactions for due items and update lastProcessedDate', () => {
      const list = [baseRecurring];
      const result = RecurringProcessor.processDueRecurring(list, '2026-10-27');

      expect(result.generatedTransactions).toHaveLength(1);
      expect(result.generatedTransactions[0].description).toBe('เงินเดือน [รายการประจำ]');
      expect(result.generatedTransactions[0].amount).toBe(35000);
      expect(result.generatedTransactions[0].date).toBe('2026-10-25');

      expect(result.updatedRecurringList[0].lastProcessedDate).toBe('2026-10-25');
    });

    it('should not generate any transaction if nothing is due', () => {
      const alreadyDone: RecurringTransaction = {
        ...baseRecurring,
        lastProcessedDate: '2026-10-25',
      };
      const result = RecurringProcessor.processDueRecurring([alreadyDone], '2026-10-27');
      expect(result.generatedTransactions).toHaveLength(0);
    });
  });

  describe('RecurringRepository CRUD', () => {
    it('should create and retrieve recurring transactions', () => {
      const res = RecurringRepository.create({
        name: 'ค่าอินเทอร์เน็ต',
        type: 'expense',
        amount: 599,
        categoryId: 'cat-utilities',
        frequency: 'monthly',
        dayOfMonth: 15,
        startDate: '2026-01-01',
      });

      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.id).toBeDefined();
        expect(res.data.amount).toBe(599);
      }

      const all = RecurringRepository.getAll();
      expect(all).toHaveLength(1);
      expect(all[0].name).toBe('ค่าอินเทอร์เน็ต');
    });

    it('should toggle active status and delete', () => {
      const createRes = RecurringRepository.create({
        name: 'Netflix',
        type: 'expense',
        amount: 419,
        categoryId: 'cat-entertainment',
        frequency: 'monthly',
        dayOfMonth: 10,
        startDate: '2026-01-01',
      });

      expect(createRes.success).toBe(true);
      if (createRes.success) {
        const id = createRes.data.id;
        const toggleRes = RecurringRepository.toggleActive(id);
        expect(toggleRes.success).toBe(true);
        if (toggleRes.success) {
          expect(toggleRes.data.isActive).toBe(false);
        }

        const deleteRes = RecurringRepository.delete(id);
        expect(deleteRes.success).toBe(true);
        expect(RecurringRepository.getAll()).toHaveLength(0);
      }
    });
  });
});
