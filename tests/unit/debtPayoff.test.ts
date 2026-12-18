import { describe, it, expect } from 'vitest';
import {
  DebtPayoffEngine,
  comparePayoffStrategies,
  analyzeZeroPercentInstallments,
} from '../../src/services/analytics/DebtPayoffEngine';
import { DebtItem } from '../../src/types/debt';

function makeDebt(overrides: Partial<DebtItem> & Pick<DebtItem, 'id' | 'name'>): DebtItem {
  return {
    debtType: 'credit_card',
    paymentMode: 'fixed',
    monthlySchedule: [],
    totalAmount: 50000,
    remainingBalance: 50000,
    interestRateAPR: 16,
    monthlyPayment: 2000,
    dueDayOfMonth: 25,
    isZeroPercent: false,
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('DebtPayoffEngine', () => {
  it('should handle 0 active debts cleanly', () => {
    const inactiveDebt = makeDebt({
      id: 'd-closed',
      name: 'หนี้ปิดแล้ว',
      remainingBalance: 0,
      isActive: false,
    });

    const comparison = comparePayoffStrategies([inactiveDebt], 2000, '2026-10', 40000);
    expect(comparison.avalanche.totalStartingDebt).toBe(0);
    expect(comparison.avalanche.totalMonthsToDebtFree).toBe(0);
    expect(comparison.avalanche.projectedDebtFreeMonth).toBe('2026-10');
    expect(comparison.avalanche.isPayoffAchievable).toBe(true);
    expect(comparison.interestSavedByAvalanche).toBe(0);
    expect(comparison.zeroPercentAlert.severity).toBe('safe');
  });

  it('Avalanche should pay off highest APR first and save strictly more interest than Snowball', () => {
    const debts: DebtItem[] = [
      // Small low-APR loan (Snowball targets this first)
      makeDebt({
        id: 'small-low-apr',
        name: 'ผ่อนมือถือ 0%',
        debtType: 'installment_0',
        totalAmount: 15000,
        remainingBalance: 15000,
        interestRateAPR: 0,
        monthlyPayment: 1500,
        isZeroPercent: true,
      }),
      // Larger high-APR personal loan (Avalanche targets this first)
      makeDebt({
        id: 'large-high-apr',
        name: 'สินเชื่อส่วนบุคคล 25%',
        debtType: 'personal_loan',
        totalAmount: 60000,
        remainingBalance: 60000,
        interestRateAPR: 25,
        monthlyPayment: 2500,
      }),
    ];

    const comparison = comparePayoffStrategies(debts, 3000, '2026-10', 50000);

    expect(comparison.avalanche.isPayoffAchievable).toBe(true);
    expect(comparison.snowball.isPayoffAchievable).toBe(true);

    // Snowball closes small-low-apr first; Avalanche focuses extra on large-high-apr
    expect(comparison.snowball.payoffOrder[0].debtId).toBe('small-low-apr');
    expect(comparison.avalanche.totalInterestPaid).toBeLessThan(
      comparison.snowball.totalInterestPaid
    );
    expect(comparison.interestSavedByAvalanche).toBeGreaterThan(100);
    expect(comparison.recommendedStrategy).toBe('avalanche');
    expect(comparison.recommendationReason).toContain('Avalanche');
  });

  it('adding extraMonthlyPayment should accelerate debt-free month and reduce total interest', () => {
    const debts: DebtItem[] = [
      makeDebt({
        id: 'cc-1',
        name: 'บัตรเครดิตหลัก',
        remainingBalance: 40000,
        interestRateAPR: 16,
        monthlyPayment: 2000,
      }),
    ];

    const base = DebtPayoffEngine.simulateStrategy(debts, 'avalanche', 0, '2026-10');
    const boosted = DebtPayoffEngine.simulateStrategy(debts, 'avalanche', 2000, '2026-10');

    expect(boosted.totalMonthsToDebtFree).toBeLessThan(base.totalMonthsToDebtFree);
    expect(boosted.totalInterestPaid).toBeLessThan(base.totalInterestPaid);
    expect(boosted.projectedDebtFreeMonth < base.projectedDebtFreeMonth).toBe(true);
  });

  it('0% APR installment debts should accrue 0 total interest and finish in exact months', () => {
    const debts: DebtItem[] = [
      makeDebt({
        id: 'zero-1',
        name: 'ผ่อนแอร์ 0%',
        debtType: 'installment_0',
        totalAmount: 24000,
        remainingBalance: 12000,
        interestRateAPR: 0,
        monthlyPayment: 2000,
        isZeroPercent: true,
      }),
    ];

    const result = DebtPayoffEngine.simulateStrategy(debts, 'snowball', 0, '2026-10');
    expect(result.isPayoffAchievable).toBe(true);
    expect(result.totalInterestPaid).toBe(0);
    expect(result.totalAmountPaid).toBe(12000);
    expect(result.totalMonthsToDebtFree).toBe(6);
    expect(result.projectedDebtFreeMonth).toBe('2027-04');
  });

  it('should detect unpayable debt (payment <= monthly interest) with warning instead of looping', () => {
    // 100,000 @ 24% APR -> monthly interest = 2,000 THB, payment = 1,500 THB (< interest)
    const unpayableDebt = makeDebt({
      id: 'bad-debt',
      name: 'หนี้ดอกเบี้ยสูงจ่ายไม่พอ',
      remainingBalance: 100000,
      interestRateAPR: 24,
      monthlyPayment: 1500,
    });

    const result = DebtPayoffEngine.simulateStrategy([unpayableDebt], 'avalanche', 0, '2026-10');
    expect(result.isPayoffAchievable).toBe(false);
    expect(result.warning).toBeDefined();
    expect(result.warning).toContain('ดอกเบี้ย');

    // Also handle 0 monthly payment cleanly
    const zeroPayDebt = makeDebt({
      id: 'zero-pay',
      name: 'หนี้ยังไม่ตั้งยอดผ่อน',
      remainingBalance: 10000,
      interestRateAPR: 10,
      monthlyPayment: 0,
    });
    const zeroResult = DebtPayoffEngine.simulateStrategy([zeroPayDebt], 'snowball', 0, '2026-10');
    expect(zeroResult.isPayoffAchievable).toBe(false);
    expect(zeroResult.warning).toBeDefined();
  });

  describe('analyzeZeroPercentInstallments', () => {
    const zeroDebts: DebtItem[] = [
      makeDebt({
        id: 'z1',
        name: 'ผ่อนมือถือ 0%',
        debtType: 'installment_0',
        remainingBalance: 18000,
        interestRateAPR: 0,
        monthlyPayment: 3000,
        remainingMonths: 6,
        isZeroPercent: true,
      }),
      makeDebt({
        id: 'z2',
        name: 'ผ่อนทีวี 0%',
        debtType: 'installment_0',
        remainingBalance: 12000,
        interestRateAPR: 0,
        monthlyPayment: 3000,
        remainingMonths: 4,
        isZeroPercent: true,
      }),
      // Non-0% debt should be ignored by zero-percent alert
      makeDebt({
        id: 'normal-cc',
        name: 'บัตรเครดิตปกติ',
        debtType: 'credit_card',
        remainingBalance: 20000,
        interestRateAPR: 16,
        monthlyPayment: 4000,
        isZeroPercent: false,
      }),
    ];

    it('should classify < 15% of monthly income as safe', () => {
      // 6,000 / 50,000 = 12% -> safe
      const alert = analyzeZeroPercentInstallments(zeroDebts, 50000, '2026-10');
      expect(alert.activeCount).toBe(2);
      expect(alert.totalMonthlyCommitment).toBe(6000);
      expect(alert.totalRemainingBalance).toBe(30000);
      expect(alert.shareOfMonthlyIncomePct).toBe(12);
      expect(alert.severity).toBe('safe');
      expect(alert.items).toHaveLength(2);
    });

    it('should classify 15%..25% of monthly income as warning', () => {
      // 6,000 / 30,000 = 20% -> warning
      const alert = analyzeZeroPercentInstallments(zeroDebts, 30000, '2026-10');
      expect(alert.shareOfMonthlyIncomePct).toBe(20);
      expect(alert.severity).toBe('warning');
    });

    it('should classify > 25% of monthly income or income <= 0 as danger', () => {
      // 6,000 / 20,000 = 30% -> danger
      const highPctAlert = analyzeZeroPercentInstallments(zeroDebts, 20000, '2026-10');
      expect(highPctAlert.shareOfMonthlyIncomePct).toBe(30);
      expect(highPctAlert.severity).toBe('danger');

      // income === 0 with active 0% installments -> danger
      const zeroIncomeAlert = analyzeZeroPercentInstallments(zeroDebts, 0, '2026-10');
      expect(zeroIncomeAlert.severity).toBe('danger');
    });

    it('should use current month scheduled amount for variable 0% PayLater debts', () => {
      const spayLater = makeDebt({
        id: 'bnpl-0',
        name: 'Shopee SPayLater 0%',
        debtType: 'bnpl',
        provider: 'Shopee SPayLater',
        paymentMode: 'variable',
        monthlySchedule: [
          { month: '2026-12', amount: 8000, isPaid: false },
          { month: '2027-01', amount: 2000, isPaid: false },
        ],
        totalAmount: 10000,
        remainingBalance: 10000,
        interestRateAPR: 0,
        monthlyPayment: 8000,
        isZeroPercent: true,
      });

      // Dec: 8,000 / 40,000 = 20% -> warning
      const decAlert = analyzeZeroPercentInstallments([spayLater], 40000, '2026-12');
      expect(decAlert.totalMonthlyCommitment).toBe(8000);
      expect(decAlert.shareOfMonthlyIncomePct).toBe(20);
      expect(decAlert.severity).toBe('warning');

      // Jan: 2,000 / 40,000 = 5% -> safe
      const janAlert = analyzeZeroPercentInstallments([spayLater], 40000, '2027-01');
      expect(janAlert.totalMonthlyCommitment).toBe(2000);
      expect(janAlert.shareOfMonthlyIncomePct).toBe(5);
      expect(janAlert.severity).toBe('safe');
    });
  });

  it('should simulate variable monthly installment schedules and accelerate with extraMonthlyPayment', () => {
    const variableBnpl = makeDebt({
      id: 'tiktok-paylater',
      name: 'TikTok PayLater',
      debtType: 'bnpl',
      provider: 'TikTok PayLater',
      paymentMode: 'variable',
      monthlySchedule: [
        { month: '2026-12', amount: 4000, isPaid: false },
        { month: '2027-01', amount: 2500, isPaid: false },
        { month: '2027-02', amount: 1500, isPaid: false },
      ],
      totalAmount: 8000,
      remainingBalance: 8000,
      interestRateAPR: 0,
      monthlyPayment: 4000,
      isZeroPercent: true,
    });

    const base = DebtPayoffEngine.simulateStrategy([variableBnpl], 'avalanche', 0, '2026-12');
    expect(base.isPayoffAchievable).toBe(true);
    expect(base.totalMonthsToDebtFree).toBe(3);
    expect(base.totalInterestPaid).toBe(0);
    expect(base.totalAmountPaid).toBe(8000);
    expect(base.projectedDebtFreeMonth).toBe('2027-03');

    // Adding 2,000 extra/month clears 8,000 in 2 months (Dec: 4000+2000=6000, Jan: 2000)
    const boosted = DebtPayoffEngine.simulateStrategy([variableBnpl], 'avalanche', 2000, '2026-12');
    expect(boosted.isPayoffAchievable).toBe(true);
    expect(boosted.totalMonthsToDebtFree).toBe(2);
    expect(boosted.totalAmountPaid).toBe(8000);
  });
});
