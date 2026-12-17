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
    lastProcessedDate: '2026-09-25',
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  describe('RecurringProcessor.isDue', () => {
    it('should be due on or after target day of month if not yet processed this month', () => {
      expect(RecurringProcessor.isDue(baseRecurring, '2026-10-25')).toBe(true);
      expect(RecurringProcessor.isDue(baseRecurring, '2026-10-27')).toBe(true);
    });

    it('should NOT be due before target day of month when previous month was already processed', () => {
      expect(RecurringProcessor.isDue(baseRecurring, '2026-10-24')).toBe(false);
    });

    it('should NOT be due if already processed this month (Idempotency)', () => {
      const processed: RecurringTransaction = {
        ...baseRecurring,
        lastProcessedDate: '2026-10-25',
      };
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
        lastProcessedDate: undefined,
      };
      expect(RecurringProcessor.isDue(futureStart, '2026-10-27')).toBe(false);

      const pastEndAlreadyProcessed: RecurringTransaction = {
        ...baseRecurring,
        endDate: '2026-09-30',
        lastProcessedDate: '2026-09-25',
      };
      expect(RecurringProcessor.isDue(pastEndAlreadyProcessed, '2026-10-27')).toBe(false);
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

  describe('RecurringProcessor Multi-Period Catch-up & Clamping', () => {
    it('should catch up multiple missed monthly periods and stop at endDate', () => {
      const missedRule: RecurringTransaction = {
        ...baseRecurring,
        startDate: '2026-01-01',
        lastProcessedDate: '2026-06-25',
        endDate: '2026-09-30',
      };

      const dueDates = RecurringProcessor.getDueDates(missedRule, '2026-10-27');
      expect(dueDates).toEqual(['2026-07-25', '2026-08-25', '2026-09-25']);
    });

    it('should clamp monthly dayOfMonth=31 across Feb, leap Feb, and 30-day months', () => {
      const endOfMonthRule: RecurringTransaction = {
        ...baseRecurring,
        dayOfMonth: 31,
        startDate: '2024-01-01',
        lastProcessedDate: undefined,
      };

      const dueDates = RecurringProcessor.getDueDates(endOfMonthRule, '2024-04-30');
      expect(dueDates).toEqual(['2024-01-31', '2024-02-29', '2024-03-31', '2024-04-30']);
    });

    it('should handle weekly catch-up accurately for dayOfWeek', () => {
      const weeklyRule: RecurringTransaction = {
        ...baseRecurring,
        name: 'ค่าออกกำลังกาย',
        type: 'expense',
        amount: 300,
        frequency: 'weekly',
        dayOfWeek: 1, // Monday
        startDate: '2026-10-01',
        lastProcessedDate: undefined,
      };

      // Mondays in Oct 2026: 5, 12, 19, 26
      const dueDates = RecurringProcessor.getDueDates(weeklyRule, '2026-10-26');
      expect(dueDates).toEqual(['2026-10-05', '2026-10-12', '2026-10-19', '2026-10-26']);
    });

    it('should clamp yearly Feb 29 to Feb 28 in non-leap years', () => {
      const yearlyLeapRule: RecurringTransaction = {
        ...baseRecurring,
        name: 'ค่าประกันรายปี',
        type: 'expense',
        amount: 12000,
        frequency: 'yearly',
        monthOfYear: 2,
        dayOfMonth: 29,
        startDate: '2024-01-01',
        lastProcessedDate: undefined,
      };

      const dueDates = RecurringProcessor.getDueDates(yearlyLeapRule, '2026-03-01');
      expect(dueDates).toEqual(['2024-02-29', '2025-02-28', '2026-02-28']);
    });

    it('getScheduledDatesInMonth should return all scheduled occurrences inside a target month', () => {
      const weeklyFriday: RecurringTransaction = {
        ...baseRecurring,
        frequency: 'weekly',
        dayOfWeek: 5, // Friday
        startDate: '2026-01-01',
      };
      // Fridays in Oct 2026: 2, 9, 16, 23, 30
      expect(RecurringProcessor.getScheduledDatesInMonth(weeklyFriday, '2026-10')).toEqual([
        '2026-10-02',
        '2026-10-09',
        '2026-10-16',
        '2026-10-23',
        '2026-10-30',
      ]);
    });
  });

  describe('RecurringProcessor.processDueRecurring', () => {
    it('should generate transactions for due items and update lastProcessedDate', () => {
      const result = RecurringProcessor.processDueRecurring([baseRecurring], '2026-10-27');

      expect(result.generatedTransactions).toHaveLength(1);
      expect(result.generatedTransactions[0].description).toBe('เงินเดือน [รายการประจำ]');
      expect(result.generatedTransactions[0].amount).toBe(35000);
      expect(result.generatedTransactions[0].date).toBe('2026-10-25');
      expect(result.updatedRecurringList[0].lastProcessedDate).toBe('2026-10-25');
    });

    it('should catch up missed periods when lastProcessedDate is multiple months behind', () => {
      const behindRule: RecurringTransaction = {
        ...baseRecurring,
        lastProcessedDate: '2026-07-25',
      };
      const result = RecurringProcessor.processDueRecurring([behindRule], '2026-10-27');

      expect(result.generatedTransactions).toHaveLength(3);
      expect(result.generatedTransactions.map((t) => t.date)).toEqual([
        '2026-08-25',
        '2026-09-25',
        '2026-10-25',
      ]);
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
