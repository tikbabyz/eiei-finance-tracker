import { describe, it, expect } from 'vitest';
import {
  calculateFinancialHealth,
  analyzeGoalFeasibility,
} from '../../src/services/analytics/HealthScoreEngine';
import { DEFAULT_CATEGORIES } from '../../src/constants/defaultCategories';
import { Transaction } from '../../src/types/transaction';
import { DebtItem } from '../../src/types/debt';
import { SavingsGoal } from '../../src/types/savingsGoal';
import { RecurringTransaction } from '../../src/types/recurringTransaction';
import { MonthlyBudget } from '../../src/types/budget';

describe('HealthScoreEngine', () => {
  it('should award excellent score (100/100) for a financially strong profile', () => {
    const transactions: Transaction[] = [
      {
        id: 't-inc',
        type: 'income',
        amount: 60000,
        date: '2026-10-01',
        categoryId: 'cat-inc-salary',
        description: 'เงินเดือน',
        createdAt: '2026-10-01T00:00:00Z',
        updatedAt: '2026-10-01T00:00:00Z',
      },
      {
        id: 't-needs',
        type: 'expense',
        amount: 20000,
        date: '2026-10-05',
        categoryId: 'cat-exp-housing',
        description: 'ค่าเช่าและอาหาร',
        createdAt: '2026-10-05T00:00:00Z',
        updatedAt: '2026-10-05T00:00:00Z',
      },
      {
        id: 't-wants',
        type: 'expense',
        amount: 10000,
        date: '2026-10-10',
        categoryId: 'cat-exp-shopping',
        description: 'ช้อปปิ้ง',
        createdAt: '2026-10-10T00:00:00Z',
        updatedAt: '2026-10-10T00:00:00Z',
      },
    ];

    const savingsGoals: SavingsGoal[] = [
      {
        id: '550e8400-e29b-41d4-a716-446655440010',
        name: 'กองทุนฉุกเฉิน',
        targetAmount: 150000,
        currentAmount: 150000, // 150,000 / 20,000 = 7.5 months >= 6 months -> 20/20
        color: '#10b981',
        icon: 'PiggyBank',
        notes: '',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-10-01T00:00:00Z',
      },
    ];

    const recurring: RecurringTransaction[] = [
      {
        id: 'rec-net',
        name: 'ค่าอินเทอร์เน็ต',
        type: 'expense',
        amount: 600,
        categoryId: 'cat-exp-housing',
        frequency: 'monthly',
        dayOfMonth: 10,
        startDate: '2026-01-01',
        isActive: true,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    ];

    const monthlyBudget: MonthlyBudget = {
      id: 'budget-2026-10',
      month: '2026-10',
      totalBudget: 40000, // spent 30,000 -> 75% <= 80% -> 10 pts
      categoryLimits: [{ categoryId: 'cat-exp-housing', limit: 25000 }], // 20k/25k within limit -> 5 pts
      createdAt: '2026-10-01T00:00:00Z',
      updatedAt: '2026-10-01T00:00:00Z',
    };

    const report = calculateFinancialHealth({
      transactions,
      categories: DEFAULT_CATEGORIES,
      debts: [],
      savingsGoals,
      recurringTransactions: recurring,
      monthlyBudget,
      month: '2026-10',
      referenceDateStr: '2026-10-20',
    });

    expect(report.overallScore).toBe(100);
    expect(report.grade).toBe('excellent');
    expect(report.savingsRatePct).toBe(50);
    expect(report.debtServiceRatioPct).toBe(0);
    expect(report.emergencyFundMonths).toBe(7.5);
    expect(report.pillars).toHaveLength(5);
  });

  it('should compute true negative savings rate, score 0 on savings pillar, and warn on deficit', () => {
    const transactions: Transaction[] = [
      {
        id: 't1',
        type: 'income',
        amount: 30000,
        date: '2026-10-01',
        categoryId: 'cat-inc-salary',
        description: 'เงินเดือน',
        createdAt: '2026-10-01T00:00:00Z',
        updatedAt: '2026-10-01T00:00:00Z',
      },
      {
        id: 't2',
        type: 'expense',
        amount: 36000,
        date: '2026-10-15',
        categoryId: 'cat-exp-shopping',
        description: 'ช้อปเกินตัว',
        createdAt: '2026-10-15T00:00:00Z',
        updatedAt: '2026-10-15T00:00:00Z',
      },
    ];

    const report = calculateFinancialHealth({
      transactions,
      categories: DEFAULT_CATEGORIES,
      debts: [],
      savingsGoals: [],
      recurringTransactions: [],
      month: '2026-10',
    });

    expect(report.savingsRatePct).toBe(-20);
    const savingsPillar = report.pillars.find((p) => p.key === 'savings_rate')!;
    expect(savingsPillar.score).toBe(0);
    expect(savingsPillar.status).toBe('needs_attention');
    expect(report.actions.some((a) => a.id === 'action-savings-deficit')).toBe(true);

    // No budget configured -> clean neutral score 10/15
    const budgetPillar = report.pillars.find((p) => p.key === 'budget_discipline')!;
    expect(budgetPillar.score).toBe(10);
  });

  it('should evaluate DSR against Bank of Thailand (ธปท.) benchmarks and normalize recurring frequencies', () => {
    const incomeTx: Transaction = {
      id: 'inc',
      type: 'income',
      amount: 40000,
      date: '2026-10-01',
      categoryId: 'cat-inc-salary',
      description: 'เงินเดือน',
      createdAt: '2026-10-01T00:00:00Z',
      updatedAt: '2026-10-01T00:00:00Z',
    };

    const makeDebt = (monthlyPayment: number): DebtItem => ({
      id: `d-${monthlyPayment}`,
      name: 'สินเชื่อ',
      debtType: 'personal_loan',
      paymentMode: 'fixed',
      monthlySchedule: [],
      totalAmount: 200000,
      remainingBalance: 150000,
      interestRateAPR: 15,
      monthlyPayment,
      dueDayOfMonth: 25,
      isZeroPercent: false,
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    });

    // 10% DSR -> 25 pts
    const r10 = calculateFinancialHealth({
      transactions: [incomeTx],
      categories: DEFAULT_CATEGORIES,
      debts: [makeDebt(4000)],
      savingsGoals: [],
      recurringTransactions: [],
      month: '2026-10',
    });
    expect(r10.pillars.find((p) => p.key === 'debt_service_ratio')?.score).toBe(25);

    // 25% DSR -> 20 pts
    const r25 = calculateFinancialHealth({
      transactions: [incomeTx],
      categories: DEFAULT_CATEGORIES,
      debts: [makeDebt(10000)],
      savingsGoals: [],
      recurringTransactions: [],
      month: '2026-10',
    });
    expect(r25.pillars.find((p) => p.key === 'debt_service_ratio')?.score).toBe(20);

    // 35% DSR -> 12 pts
    const r35 = calculateFinancialHealth({
      transactions: [incomeTx],
      categories: DEFAULT_CATEGORIES,
      debts: [makeDebt(14000)],
      savingsGoals: [],
      recurringTransactions: [],
      month: '2026-10',
    });
    expect(r35.pillars.find((p) => p.key === 'debt_service_ratio')?.score).toBe(12);

    // 45% DSR -> 6 pts + recurring burden across daily/weekly/monthly/yearly
    const recurringMix: RecurringTransaction[] = [
      {
        id: 'r-daily',
        name: 'กาแฟ',
        type: 'expense',
        amount: 100, // 3,000/mo
        categoryId: 'cat-exp-food',
        frequency: 'daily',
        startDate: '2026-01-01',
        isActive: true,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
      {
        id: 'r-weekly',
        name: 'ฟิตเนส',
        type: 'expense',
        amount: 1000, // 4,330/mo
        categoryId: 'cat-exp-health',
        frequency: 'weekly',
        dayOfWeek: 1,
        startDate: '2026-01-01',
        isActive: true,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
      {
        id: 'r-monthly',
        name: 'ค่าเช่า',
        type: 'expense',
        amount: 12000, // 12,000/mo
        categoryId: 'cat-exp-housing',
        frequency: 'monthly',
        dayOfMonth: 1,
        startDate: '2026-01-01',
        isActive: true,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
      {
        id: 'r-yearly',
        name: 'ประกันรายปี',
        type: 'expense',
        amount: 12000, // 1,000/mo
        categoryId: 'cat-exp-health',
        frequency: 'yearly',
        monthOfYear: 6,
        dayOfMonth: 15,
        startDate: '2026-01-01',
        isActive: true,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    ];
    // Total recurring = 3000 + 4330 + 12000 + 1000 = 20,330 / 40,000 = 50.83% (<= 55% -> 10 pts)
    const r45 = calculateFinancialHealth({
      transactions: [incomeTx],
      categories: DEFAULT_CATEGORIES,
      debts: [makeDebt(18000)],
      savingsGoals: [],
      recurringTransactions: recurringMix,
      month: '2026-10',
    });
    expect(r45.pillars.find((p) => p.key === 'debt_service_ratio')?.score).toBe(6);
    expect(r45.recurringBurdenPct).toBe(50.83);
    expect(r45.pillars.find((p) => p.key === 'recurring_burden')?.score).toBe(10);
  });

  it('should compute DSR using current month scheduled payment for variable BNPL debts and handle baseSalary=0 cleanly', () => {
    const decIncome: Transaction = {
      id: 'inc-dec',
      type: 'income',
      amount: 40000,
      date: '2026-12-01',
      categoryId: 'cat-inc-salary',
      description: 'เงินเดือน ธ.ค.',
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    };
    const janIncome: Transaction = {
      ...decIncome,
      id: 'inc-jan',
      date: '2027-01-01',
      description: 'เงินเดือน ม.ค.',
    };

    const variableBnpl: DebtItem = {
      id: 'bnpl-dsr',
      name: 'Shopee SPayLater',
      debtType: 'bnpl',
      provider: 'Shopee SPayLater',
      paymentMode: 'variable',
      monthlySchedule: [
        { month: '2026-12', amount: 14000, isPaid: false }, // 35% DSR -> 12 pts
        { month: '2027-01', amount: 4000, isPaid: false },  // 10% DSR -> 25 pts
      ],
      totalAmount: 18000,
      remainingBalance: 18000,
      interestRateAPR: 0,
      monthlyPayment: 14000,
      dueDayOfMonth: 10,
      isZeroPercent: true,
      isActive: true,
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
    };

    const decReport = calculateFinancialHealth({
      transactions: [decIncome],
      categories: DEFAULT_CATEGORIES,
      debts: [variableBnpl],
      savingsGoals: [],
      recurringTransactions: [],
      month: '2026-12',
    });
    expect(decReport.debtServiceRatioPct).toBe(35);
    expect(decReport.pillars.find((p) => p.key === 'debt_service_ratio')?.score).toBe(12);

    const janReport = calculateFinancialHealth({
      transactions: [janIncome],
      categories: DEFAULT_CATEGORIES,
      debts: [variableBnpl],
      savingsGoals: [],
      recurringTransactions: [],
      month: '2027-01',
    });
    expect(janReport.debtServiceRatioPct).toBe(10);
    expect(janReport.pillars.find((p) => p.key === 'debt_service_ratio')?.score).toBe(25);

    // baseSalary === 0 with no transactions -> no NaN or divide-by-zero
    const emptyReport = calculateFinancialHealth({
      transactions: [],
      categories: DEFAULT_CATEGORIES,
      debts: [],
      savingsGoals: [],
      recurringTransactions: [],
      salaryPlan: {
        baseSalary: 0,
        preset: '50_30_20',
        needsPercentage: 50,
        debtPercentage: 0,
        wantsPercentage: 30,
        savingsPercentage: 20,
      },
      month: '2026-12',
    });
    expect(Number.isFinite(emptyReport.overallScore)).toBe(true);
    expect(emptyReport.debtServiceRatioPct).toBe(0);
  });

  describe('analyzeGoalFeasibility', () => {
    const goals: SavingsGoal[] = [
      {
        id: 'g-done',
        name: 'ซื้อหูฟัง',
        targetAmount: 5000,
        currentAmount: 5000,
        deadline: '2026-12-31',
        color: '#10b981',
        icon: 'PiggyBank',
        notes: '',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-10-01T00:00:00Z',
      },
      {
        id: 'g-trip',
        name: 'ทริปญี่ปุ่น',
        targetAmount: 60000,
        currentAmount: 12000, // remaining 48,000 over 6 months -> 8,000/mo
        deadline: '2027-04-01',
        color: '#3b82f6',
        icon: 'Plane',
        notes: '',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-10-01T00:00:00Z',
      },
      {
        id: 'g-open',
        name: 'กองทุนเกษียณ',
        targetAmount: 500000,
        currentAmount: 50000,
        color: '#8b5cf6',
        icon: 'TrendingUp',
        notes: '',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-10-01T00:00:00Z',
      },
    ];

    it('should mark goals on_track and allocate surplus to no_deadline goals when capacity is sufficient', () => {
      const report = analyzeGoalFeasibility(goals, 12000, '2026-10-01');
      expect(report.isFullyFeasible).toBe(true);
      expect(report.totalRequiredMonthlySaving).toBe(8000);
      expect(report.monthlySurplusOrGap).toBe(4000);

      const doneItem = report.goals.find((g) => g.goalId === 'g-done')!;
      expect(doneItem.status).toBe('completed');

      const tripItem = report.goals.find((g) => g.goalId === 'g-trip')!;
      expect(tripItem.status).toBe('on_track');
      expect(tripItem.allocatedMonthlySaving).toBe(8000);
      expect(tripItem.shortfallPerMonth).toBe(0);

      const openItem = report.goals.find((g) => g.goalId === 'g-open')!;
      expect(openItem.status).toBe('no_deadline');
      expect(openItem.allocatedMonthlySaving).toBe(4000);
      expect(openItem.projectedCompletionMonth).not.toBeNull();
    });

    it('should identify stretch, at_risk, and overdue goals when capacity is insufficient', () => {
      const tightReport = analyzeGoalFeasibility(goals, 6400, '2026-10-01'); // 80% of 8,000 -> stretch
      expect(tightReport.isFullyFeasible).toBe(false);
      expect(tightReport.goals.find((g) => g.goalId === 'g-trip')?.status).toBe('stretch');

      const riskReport = analyzeGoalFeasibility(goals, 2000, '2026-10-01'); // 25% of 8,000 -> at_risk
      expect(riskReport.goals.find((g) => g.goalId === 'g-trip')?.status).toBe('at_risk');

      const overdueGoal: SavingsGoal = {
        ...goals[1],
        id: 'g-late',
        deadline: '2026-09-01',
      };
      const overdueReport = analyzeGoalFeasibility([overdueGoal], 10000, '2026-10-01');
      expect(overdueReport.isFullyFeasible).toBe(false);
      expect(overdueReport.goals[0].status).toBe('overdue');
    });
  });
});
