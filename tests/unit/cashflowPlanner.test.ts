import { describe, it, expect } from 'vitest';
import {
  buildMonthlyCashflowCalendar,
  getUpcomingCommitments,
  getCalendarGridCells,
} from '../../src/services/analytics/CashflowPlannerEngine';
import { DEFAULT_CATEGORIES } from '../../src/constants/defaultCategories';
import { Transaction } from '../../src/types/transaction';
import { RecurringTransaction } from '../../src/types/recurringTransaction';
import { DebtItem } from '../../src/types/debt';
import { PlannerTask } from '../../src/types/planner';
import { SalaryPlanSettings } from '../../src/types/salaryPlan';

describe('CashflowPlannerEngine', () => {
  const salaryPlan: SalaryPlanSettings = {
    baseSalary: 40000,
    preset: '50_30_20',
    needsPercentage: 50,
    debtPercentage: 0,
    wantsPercentage: 30,
    savingsPercentage: 20, // 8,000 planned savings
  };

  const recurringTransactions: RecurringTransaction[] = [
    {
      id: 'rec-salary',
      name: 'เงินเดือนประจำ',
      type: 'income',
      amount: 40000,
      categoryId: 'cat-inc-salary',
      frequency: 'monthly',
      dayOfMonth: 25,
      startDate: '2026-01-01',
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'rec-rent',
      name: 'ค่าเช่าห้อง',
      type: 'expense',
      amount: 8000,
      categoryId: 'cat-exp-housing',
      frequency: 'monthly',
      dayOfMonth: 5,
      startDate: '2026-01-01',
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'rec-net',
      name: 'ค่าอินเทอร์เน็ต',
      type: 'expense',
      amount: 600,
      categoryId: 'cat-exp-housing',
      frequency: 'monthly',
      dayOfMonth: 15,
      startDate: '2026-01-01',
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ];

  const debts: DebtItem[] = [
    {
      id: 'debt-car',
      name: 'ค่างวดรถยนต์',
      debtType: 'auto_loan',
      paymentMode: 'fixed',
      monthlySchedule: [],
      totalAmount: 400000,
      remainingBalance: 200000,
      interestRateAPR: 4,
      monthlyPayment: 7000,
      dueDayOfMonth: 20,
      isZeroPercent: false,
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'debt-phone',
      name: 'ผ่อนมือถือ 0%',
      debtType: 'installment_0',
      paymentMode: 'fixed',
      monthlySchedule: [],
      totalAmount: 30000,
      remainingBalance: 15000,
      interestRateAPR: 0,
      monthlyPayment: 2000,
      dueDayOfMonth: 10,
      isZeroPercent: true,
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ];

  const plannerTasks: PlannerTask[] = [
    {
      id: 'task-1',
      title: 'ตรวจสุขภาพฟัน',
      date: '2026-10-18',
      time: '14:00',
      lifeCategory: 'health',
      priority: 'medium',
      isCompleted: false,
      estimatedCost: 1500,
      createdAt: '2026-10-01T00:00:00Z',
      updatedAt: '2026-10-01T00:00:00Z',
    },
    {
      id: 'task-2',
      title: 'ซื้อของเข้าบ้าน',
      date: '2026-10-12',
      lifeCategory: 'errand',
      priority: 'low',
      isCompleted: true,
      estimatedCost: 1200,
      createdAt: '2026-10-01T00:00:00Z',
      updatedAt: '2026-10-12T00:00:00Z',
    },
  ];

  it('buildMonthlyCashflowCalendar reconciles paid vs overdue vs due_today vs upcoming and computes SafeToSpend', () => {
    const transactions: Transaction[] = [
      // Paid rent via recurring processor description
      {
        id: 'tx-rent',
        type: 'expense',
        amount: 8000,
        date: '2026-10-05',
        categoryId: 'cat-exp-housing',
        description: 'ค่าเช่าห้อง [รายการประจำ]',
        createdAt: '2026-10-05T08:00:00Z',
        updatedAt: '2026-10-05T08:00:00Z',
      },
      // Regular daily food spend
      {
        id: 'tx-food',
        type: 'expense',
        amount: 4400,
        date: '2026-10-14',
        categoryId: 'cat-exp-food',
        description: 'อาหารสัปดาห์ที่ 2',
        createdAt: '2026-10-14T12:00:00Z',
        updatedAt: '2026-10-14T12:00:00Z',
      },
    ];

    // As of 2026-10-15:
    // - rec-rent (Oct 5) -> PAID (reconciled!)
    // - debt-phone (Oct 10) -> OVERDUE (unpaid, 2,000)
    // - rec-net (Oct 15) -> DUE_TODAY (unpaid, 600)
    // - debt-car (Oct 20) -> UPCOMING (unpaid, 7,000)
    // - rec-salary (Oct 25) -> UPCOMING inflow (40,000)
    const calendar = buildMonthlyCashflowCalendar('2026-10', {
      transactions,
      recurringTransactions,
      debts,
      plannerTasks,
      categories: DEFAULT_CATEGORIES,
      salaryPlan,
      todayStr: '2026-10-15',
    });

    expect(calendar.days).toHaveLength(31);
    expect(calendar.label).toBe('ตุลาคม 2026');
    expect(calendar.days[14].isToday).toBe(true); // Oct 15

    // Check reconciliation statuses
    const rentItem = calendar.items.find((i) => i.sourceId === 'rec-rent')!;
    expect(rentItem.status).toBe('paid');
    expect(rentItem.linkedTransactionId).toBe('tx-rent');

    const phoneDebtItem = calendar.items.find((i) => i.sourceId === 'debt-phone')!;
    expect(phoneDebtItem.status).toBe('overdue');

    const netItem = calendar.items.find((i) => i.sourceId === 'rec-net')!;
    expect(netItem.status).toBe('due_today');

    const carDebtItem = calendar.items.find((i) => i.sourceId === 'debt-car')!;
    expect(carDebtItem.status).toBe('upcoming');

    // Safe-to-Spend math:
    // expectedIncome = 40,000
    // actualExpenseToDate = 8,000 + 4,400 = 12,400
    // upcomingRecurringExpenses = 600 (rec-net only; rec-rent is paid!)
    // upcomingDebtPayments = 2,000 + 7,000 = 9,000
    // plannedSavingsTarget = 40,000 * 20% = 8,000
    // upcomingPlannedTaskCosts = 1,500 (task-1 only; task-2 is completed)
    // safeToSpendTotal = 40,000 - 12,400 - 9,600 - 8,000 = 10,000
    // remainingDaysInMonth = 31 - 15 + 1 = 17 days
    // safeToSpendPerDay = round2(10,000 / 17) = 588.24
    expect(calendar.safeToSpend.actualExpenseToDate).toBe(12400);
    expect(calendar.safeToSpend.upcomingRecurringExpenses).toBe(600);
    expect(calendar.safeToSpend.upcomingDebtPayments).toBe(9000);
    expect(calendar.safeToSpend.upcomingPlannedTaskCosts).toBe(1500);
    expect(calendar.safeToSpend.plannedSavingsTarget).toBe(8000);
    expect(calendar.safeToSpend.safeToSpendTotal).toBe(10000);
    expect(calendar.safeToSpend.remainingDaysInMonth).toBe(17);
    expect(calendar.safeToSpend.safeToSpendPerDay).toBe(588.24);
    expect(calendar.safeToSpend.status).toBe('comfortable');

    // Day cell task counts
    expect(calendar.days[11].taskCount).toBe(1); // Oct 12
    expect(calendar.days[11].completedTaskCount).toBe(1);
    expect(calendar.days[9].hasOverdue).toBe(true); // Oct 10
    expect(calendar.days[19].hasDebtDue).toBe(true); // Oct 20
  });

  it('buildMonthlyCashflowCalendar flags deficit status when overspent', () => {
    const overspentTxs: Transaction[] = [
      {
        id: 'tx-big',
        type: 'expense',
        amount: 35000,
        date: '2026-10-03',
        categoryId: 'cat-exp-shopping',
        description: 'ซื้อของชิ้นใหญ่',
        createdAt: '2026-10-03T10:00:00Z',
        updatedAt: '2026-10-03T10:00:00Z',
      },
    ];

    const calendar = buildMonthlyCashflowCalendar('2026-10', {
      transactions: overspentTxs,
      recurringTransactions,
      debts,
      salaryPlan,
      todayStr: '2026-10-20',
    });

    expect(calendar.safeToSpend.safeToSpendTotal).toBeLessThan(0);
    expect(calendar.safeToSpend.safeToSpendPerDay).toBeLessThan(0);
    expect(calendar.safeToSpend.status).toBe('deficit');
  });

  it('getUpcomingCommitments spans cross-year boundaries and includes current-month overdue bills while excluding paid bills', () => {
    const yearEndTxs: Transaction[] = [
      {
        id: 'tx-paid-rent',
        type: 'expense',
        amount: 8000,
        date: '2026-12-05',
        categoryId: 'cat-exp-housing',
        description: 'จ่ายค่าเช่าห้องเรียบร้อย',
        createdAt: '2026-12-05T08:00:00Z',
        updatedAt: '2026-12-05T08:00:00Z',
      },
    ];

    // On 2026-12-29 with daysAhead=7 -> window extends to 2027-01-05!
    // Unpaid Dec overdue: debt-phone (Dec 10), rec-net (Dec 15), debt-car (Dec 20)
    // Paid Dec excluded: rec-rent (Dec 5)
    // Recurring income excluded: rec-salary (Dec 25)
    // Upcoming Jan: rec-rent (2027-01-05)
    const commitments = getUpcomingCommitments(7, {
      transactions: yearEndTxs,
      recurringTransactions,
      debts,
      categories: DEFAULT_CATEGORIES,
      todayStr: '2026-12-29',
    });

    expect(commitments.map((c) => `${c.sourceId}@${c.date}`)).toEqual([
      'debt-phone@2026-12-10',
      'rec-net@2026-12-15',
      'debt-car@2026-12-20',
      'rec-rent@2027-01-05',
    ]);
    expect(commitments.some((c) => c.kind === 'recurring_income')).toBe(false);
  });

  it('getCalendarGridCells pads leading and trailing days cleanly into multiples of 7', () => {
    const calendar = buildMonthlyCashflowCalendar('2026-10', {
      transactions: [],
      recurringTransactions: [],
      debts: [],
      todayStr: '2026-10-15',
    });

    const sunGrid = getCalendarGridCells(calendar, false);
    expect(sunGrid.length % 7).toBe(0);
    expect(sunGrid.filter((c) => c.inCurrentMonth)).toHaveLength(31);

    const monGrid = getCalendarGridCells(calendar, true);
    expect(monGrid.length % 7).toBe(0);
    expect(monGrid.filter((c) => c.inCurrentMonth)).toHaveLength(31);
  });

  it('plots variable BNPL monthly schedules accurately, marks paid months, skips unscheduled months, and handles baseSalary=0 safely', () => {
    const variableDebt: DebtItem = {
      id: 'debt-spay',
      name: 'Shopee SPayLater',
      debtType: 'bnpl',
      provider: 'Shopee SPayLater',
      paymentMode: 'variable',
      monthlySchedule: [
        { month: '2026-12', amount: 3450, isPaid: true, paidAt: '2026-12-08', note: 'จ่ายแล้ว 3 บิล' },
        { month: '2027-01', amount: 1850, isPaid: false, note: 'งวด ม.ค.' },
        { month: '2027-02', amount: 950, isPaid: false },
      ],
      totalAmount: 6250,
      remainingBalance: 2800,
      interestRateAPR: 0,
      monthlyPayment: 1850,
      dueDayOfMonth: 31, // Should clamp to 28 in Feb 2027
      isZeroPercent: true,
      isActive: true,
      notes: 'บิลช้อปปี้',
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-12-08T00:00:00Z',
    };

    const zeroSalaryPlan: SalaryPlanSettings = {
      baseSalary: 0,
      preset: '50_30_20',
      needsPercentage: 50,
      debtPercentage: 0,
      wantsPercentage: 30,
      savingsPercentage: 20,
    };

    // Dec 2026: plotted as 'paid' (not counted in upcomingDebtPayments)
    const decCal = buildMonthlyCashflowCalendar('2026-12', {
      transactions: [],
      recurringTransactions: [],
      debts: [variableDebt],
      salaryPlan: zeroSalaryPlan,
      todayStr: '2026-12-15',
    });
    const decItem = decCal.items.find((i) => i.sourceId === 'debt-spay');
    expect(decItem).toBeDefined();
    expect(decItem?.amount).toBe(3450);
    expect(decItem?.status).toBe('paid');
    expect(decItem?.notes).toContain('จ่ายแล้ว 3 บิล');
    expect(decCal.safeToSpend.upcomingDebtPayments).toBe(0);
    expect(Number.isFinite(decCal.safeToSpend.safeToSpendPerDay)).toBe(true);

    // Feb 2027: dueDay 31 clamped to 2027-02-28 with exact amount 950
    const febCal = buildMonthlyCashflowCalendar('2027-02', {
      transactions: [],
      recurringTransactions: [],
      debts: [variableDebt],
      todayStr: '2027-02-10',
    });
    const febItem = febCal.items.find((i) => i.sourceId === 'debt-spay');
    expect(febItem?.date).toBe('2027-02-28');
    expect(febItem?.amount).toBe(950);
    expect(febItem?.status).toBe('upcoming');
    expect(febCal.safeToSpend.upcomingDebtPayments).toBe(950);

    // Mar 2027: not in schedule -> skipped completely!
    const marCal = buildMonthlyCashflowCalendar('2027-03', {
      transactions: [],
      recurringTransactions: [],
      debts: [variableDebt],
      todayStr: '2027-03-01',
    });
    expect(marCal.items.find((i) => i.sourceId === 'debt-spay')).toBeUndefined();

    // Cross-year getUpcomingCommitments from 2026-12-28 with 10 days ahead:
    // Dec is paid (excluded), Jan (due day 5) included with exact Jan amount
    const crossYearDebt: DebtItem = {
      ...variableDebt,
      id: 'debt-spay-5',
      dueDayOfMonth: 5,
    };
    const upcoming = getUpcomingCommitments(10, {
      transactions: [],
      recurringTransactions: [],
      debts: [crossYearDebt],
      todayStr: '2026-12-28',
    });
    expect(upcoming).toHaveLength(1);
    expect(upcoming[0].date).toBe('2027-01-05');
    expect(upcoming[0].amount).toBe(1850);
  });

  it('does not flag uncompleted past daily tasks or recurring income as overdue, while still flagging unpaid past debt_due and recurring_expense', () => {
    const pastUncompletedTask: PlannerTask = {
      id: 'task-past-uncompleted',
      title: 'จัดโต๊ะทำงาน',
      date: '2026-10-08',
      lifeCategory: 'personal',
      priority: 'medium',
      isCompleted: false,
      estimatedCost: 500,
      createdAt: '2026-10-01T00:00:00Z',
      updatedAt: '2026-10-01T00:00:00Z',
    };

    const pastRecurringIncome: RecurringTransaction = {
      id: 'rec-past-income',
      name: 'ค่าขนมรายเดือน',
      type: 'income',
      amount: 3000,
      categoryId: 'cat-inc-salary',
      frequency: 'monthly',
      dayOfMonth: 7,
      startDate: '2026-01-01',
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    const calendar = buildMonthlyCashflowCalendar('2026-10', {
      transactions: [],
      recurringTransactions: [
        pastRecurringIncome,
        recurringTransactions[1], // rec-rent on Oct 5 (unpaid recurring_expense)
      ],
      debts: [debts[1]], // debt-phone on Oct 10 (unpaid debt_due)
      plannerTasks: [pastUncompletedTask],
      categories: DEFAULT_CATEGORIES,
      todayStr: '2026-10-15',
    });

    // Past uncompleted daily_task (Oct 8) must NEVER trigger hasOverdue or overdueItems
    const taskDayCell = calendar.days[7]; // Oct 8
    expect(taskDayCell.date).toBe('2026-10-08');
    expect(taskDayCell.taskCount).toBe(1);
    expect(taskDayCell.hasOverdue).toBe(false);

    // Past unpaid recurring_income (Oct 7) must NEVER trigger hasOverdue or overdueItems
    const incomeDayCell = calendar.days[6]; // Oct 7
    expect(incomeDayCell.date).toBe('2026-10-07');
    expect(incomeDayCell.hasOverdue).toBe(false);

    // Past unpaid recurring_expense (Oct 5) and debt_due (Oct 10) MUST trigger hasOverdue and appear in overdueItems
    const rentDayCell = calendar.days[4]; // Oct 5
    expect(rentDayCell.date).toBe('2026-10-05');
    expect(rentDayCell.hasOverdue).toBe(true);

    const debtDayCell = calendar.days[9]; // Oct 10
    expect(debtDayCell.date).toBe('2026-10-10');
    expect(debtDayCell.hasOverdue).toBe(true);

    expect(calendar.overdueItems.map((item) => item.sourceId)).toEqual([
      'rec-rent',
      'debt-phone',
    ]);
    expect(calendar.overdueItems.some((item) => item.kind === 'daily_task')).toBe(false);
    expect(calendar.overdueItems.some((item) => item.kind === 'recurring_income')).toBe(false);
  });

  it('tracks both actualInflow and actualOutflow on the same day while excluding internal book transfers', () => {
    const sameDayTxs: Transaction[] = [
      {
        id: 'tx-day-in',
        type: 'income',
        amount: 25000,
        date: '2026-12-28',
        categoryId: 'cat-inc-salary',
        description: 'เงินเดือน',
        createdAt: '2026-12-28T09:00:00Z',
        updatedAt: '2026-12-28T09:00:00Z',
      },
      {
        id: 'tx-day-out',
        type: 'expense',
        amount: 8017.41,
        date: '2026-12-28',
        categoryId: 'cat-exp-debt',
        description: 'Shopee + TikTok',
        createdAt: '2026-12-28T10:00:00Z',
        updatedAt: '2026-12-28T10:00:00Z',
      },
      {
        id: 'tx-day-transfer',
        type: 'expense',
        amount: 3000,
        date: '2026-12-28',
        categoryId: 'cat-exp-transfer',
        description: 'โอนระหว่างสมุด',
        transferGroupId: 'grp-1',
        transferKind: 'book_transfer',
        createdAt: '2026-12-28T11:00:00Z',
        updatedAt: '2026-12-28T11:00:00Z',
      },
    ];

    const calendar = buildMonthlyCashflowCalendar('2026-12', {
      transactions: sameDayTxs,
      recurringTransactions: [],
      debts: [],
      categories: DEFAULT_CATEGORIES,
      todayStr: '2026-12-29',
    });

    const day28 = calendar.days[27];
    expect(day28.actualInflow).toBe(25000);
    expect(day28.actualOutflow).toBe(8017.41);
  });
});
