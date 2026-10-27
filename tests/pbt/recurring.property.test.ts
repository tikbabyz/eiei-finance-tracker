import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { RecurringProcessor } from '../../src/services/recurring/RecurringProcessor';
import { RecurringTransaction } from '../../src/types/recurringTransaction';

describe('Property-Based Testing: RecurringProcessor Idempotency (PBT-03, US-22)', () => {
  const recurringArbitrary = fc.record({
    id: fc.uuid(),
    name: fc.string({ minLength: 1, maxLength: 50 }),
    type: fc.constantFrom<'income' | 'expense'>('income', 'expense'),
    amount: fc.double({ min: 1, max: 1000000, noNaN: true }).map((a) => Math.round(a * 100) / 100),
    categoryId: fc.uuid(),
    frequency: fc.constantFrom<'daily' | 'weekly' | 'monthly' | 'yearly'>('daily', 'weekly', 'monthly', 'yearly'),
    dayOfMonth: fc.integer({ min: 1, max: 28 }),
    dayOfWeek: fc.integer({ min: 0, max: 6 }),
    monthOfYear: fc.integer({ min: 1, max: 12 }),
    startDate: fc.constant('2026-01-01'),
    isActive: fc.boolean(),
    createdAt: fc.constant('2026-01-01T00:00:00.000Z'),
    updatedAt: fc.constant('2026-01-01T00:00:00.000Z'),
  }) as fc.Arbitrary<RecurringTransaction>;

  it('Property: Consecutive processing on the same date is idempotent (Second run produces 0 transactions)', () => {
    fc.assert(
      fc.property(fc.array(recurringArbitrary, { minLength: 1, maxLength: 10 }), (list) => {
        const currentDate = '2026-10-27';

        // รอบที่ 1: ประมวลผลครั้งแรก
        const firstPass = RecurringProcessor.processDueRecurring(list, currentDate);

        // รอบที่ 2: นำผลลัพธ์ของ updatedRecurringList มาประมวลผลซ้ำในวันเดียวกันทันที
        const secondPass = RecurringProcessor.processDueRecurring(firstPass.updatedRecurringList, currentDate);

        // การันตีว่ารอบที่ 2 จะต้องไม่มีรายการใดถูกสร้างซ้ำอีกเด็ดขาด (Generated = 0)
        expect(secondPass.generatedTransactions).toHaveLength(0);
      }),
      { numRuns: 50 }
    );
  });
});
