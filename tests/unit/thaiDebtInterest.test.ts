import { describe, it, expect, beforeEach } from 'vitest';
import ExcelJS from 'exceljs';
import {
  DebtInterestEngine,
  calculateDailyInterest,
  calculateAccruedInterest,
  calculateDaysSinceDate,
  calculateMinimumPayment,
  calculatePaymentSplit,
  calculateCreditUtilization,
  calculatePortfolioInterestSummary,
} from '../../src/services/analytics/DebtInterestEngine';
import { DebtRepository } from '../../src/services/storage/DebtRepository';
import { StorageService } from '../../src/services/storage/StorageService';
import { BackupRestoreService } from '../../src/services/backup/BackupRestoreService';
import { ExcelExportService } from '../../src/services/excel/ExcelExportService';
import {
  DebtItem,
  THAI_DEBT_PRODUCT_PRESETS,
  UpdateDebtDTOSchema,
} from '../../src/types/debt';
import { WorkspaceSnapshotSchema } from '../../src/lib/db/syncSchema';
import { DEFAULT_CATEGORIES } from '../../src/constants/defaultCategories';

function makeDebt(overrides: Partial<DebtItem> & Pick<DebtItem, 'id' | 'name'>): DebtItem {
  return {
    debtType: 'cash_card',
    paymentMode: 'fixed',
    monthlySchedule: [],
    totalAmount: 30000,
    remainingBalance: 30000,
    interestRateAPR: 25,
    monthlyPayment: 900,
    dueDayOfMonth: 2,
    isZeroPercent: false,
    isActive: true,
    paymentHistory: [],
    drawdownHistory: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('Thai Debt Interest Calculation Engine & BoT Rules', () => {
  beforeEach(() => {
    StorageService.clear();
  });

  it('computes Umay+ 25% APR daily reducing interest and flags 3% minimum payment trap', () => {
    // ฿30,000 * 25% / 365 = ฿20.55/day; 30 days = ฿616.44
    expect(calculateDailyInterest(30000, 25)).toBe(20.55);
    expect(calculateAccruedInterest(30000, 25, 30)).toBe(616.44);
    expect(DebtInterestEngine.calculateDailyInterest(30000, 25)).toBe(20.55);

    const umay = makeDebt({
      id: 'umay-1',
      name: 'ยูเมะพลัส',
      debtType: 'cash_card',
      provider: 'ยูเมะพลัส (Umay+)',
      remainingBalance: 30000,
      interestRateAPR: 25,
      minPaymentPct: 3,
      minPaymentFloor: 200,
      creditLimit: 50000,
    });

    const minInfo = calculateMinimumPayment(umay);
    // 3% of 30,000 = 900; 30-day interest = 616.44 (~68.5% of min payment!) -> trap!
    expect(minInfo.amount).toBe(900);
    expect(minInfo.pctUsed).toBe(3);
    expect(minInfo.floorUsed).toBe(200);
    expect(minInfo.monthlyInterest).toBe(616.44);
    expect(minInfo.principalReductionAtMin).toBe(283.56);
    expect(minInfo.isMinTrap).toBe(true);
    expect(minInfo.warningText).toBeTruthy();

    // Floor kicks in on small balance (3% of ฿3,000 = ฿90 -> floor ฿200)
    const smallUmay = makeDebt({
      id: 'umay-small',
      name: 'ยูเมะพลัสยอดเล็ก',
      debtType: 'cash_card',
      remainingBalance: 3000,
      interestRateAPR: 25,
      minPaymentPct: 3,
      minPaymentFloor: 200,
    });
    const smallMin = calculateMinimumPayment(smallUmay);
    expect(smallMin.amount).toBe(200);
    expect(smallMin.isMinTrap).toBe(false);
  });

  it('computes Thai Credit Card 16% APR & 8% minimum payment (not a trap at 8%)', () => {
    const card = makeDebt({
      id: 'cc-1',
      name: 'บัตรเครดิต KBank',
      debtType: 'credit_card',
      remainingBalance: 25000,
      interestRateAPR: 16,
      monthlyPayment: 2000,
      minPaymentPct: 8,
      minPaymentFloor: 500,
      creditLimit: 60000,
    });

    // 25,000 * 16% * 30 / 365 = 328.77; 8% min = 2,000 -> interest is only ~16.4% of min
    const minInfo = calculateMinimumPayment(card);
    expect(minInfo.amount).toBe(2000);
    expect(minInfo.monthlyInterest).toBe(328.77);
    expect(minInfo.principalReductionAtMin).toBe(1671.23);
    expect(minInfo.isMinTrap).toBe(false);
    expect(minInfo.warningText).toBeUndefined();
  });

  it('computes Shopee SEasyCash 33% Nano Finance daily & 30-day reducing interest', () => {
    // ฿20,000 * 33% / 365 = ฿18.08/day; 30 days = ฿542.47
    expect(calculateDailyInterest(20000, 33)).toBe(18.08);
    expect(calculateAccruedInterest(20000, 33, 30)).toBe(542.47);
  });

  it('applies BoT legal payment allocation order: 1) Fees -> 2) Accrued Interest -> 3) Principal', () => {
    // Balance 30,000 @ 25% APR for 30 days -> accrued interest = 616.44
    // User pays ฿1,500 with ฿100 collection fee:
    //   fee = 100 -> remaining 1,400
    //   interest = 616.44 -> remaining 783.56
    //   principal = 783.56 -> newBalance = 29,216.44
    const split = calculatePaymentSplit(30000, 25, 1500, { days: 30, feePaid: 100 });
    expect(split.feePaid).toBe(100);
    expect(split.accruedInterest).toBe(616.44);
    expect(split.interestPaid).toBe(616.44);
    expect(split.principalPaid).toBe(783.56);
    expect(split.newBalance).toBe(29216.44);
    expect(split.coversInterest).toBe(true);
    expect(split.isMinimumTrap).toBe(false);

    // Partial payment smaller than fee + interest -> 0 goes to principal, flagged as trap
    const underpay = calculatePaymentSplit(30000, 25, 500, { days: 30, feePaid: 100 });
    expect(underpay.feePaid).toBe(100);
    expect(underpay.interestPaid).toBe(400);
    expect(underpay.principalPaid).toBe(0);
    expect(underpay.newBalance).toBe(30000);
    expect(underpay.coversInterest).toBe(false);
    expect(underpay.isMinimumTrap).toBe(true);

    // 0% installment -> 0 interest, 100% goes to principal
    const zeroSplit = calculatePaymentSplit(10000, 25, 2500, { isZeroPercent: true });
    expect(zeroSplit.accruedInterest).toBe(0);
    expect(zeroSplit.interestPaid).toBe(0);
    expect(zeroSplit.principalPaid).toBe(2500);
    expect(zeroSplit.newBalance).toBe(7500);
    expect(zeroSplit.isMinimumTrap).toBe(false);

    // Overpayment clamps principal to remainingBalance
    const overpay = calculatePaymentSplit(1000, 25, 1500, { customInterest: 50 });
    expect(overpay.interestPaid).toBe(50);
    expect(overpay.principalPaid).toBe(1000);
    expect(overpay.newBalance).toBe(0);
    expect(overpay.unapplied).toBe(450);
  });

  it('computes days since last payment safely with clamping and defaults', () => {
    expect(calculateDaysSinceDate(undefined, '2026-10-30')).toBe(30);
    expect(calculateDaysSinceDate('2026-10-15', '2026-10-30')).toBe(15);
    expect(calculateDaysSinceDate('2026-10-30', '2026-10-30')).toBe(1);
    expect(calculateDaysSinceDate('2026-11-05', '2026-10-30')).toBe(30); // future -> default 30
    expect(calculateDaysSinceDate('2024-01-01', '2026-10-30')).toBe(365); // capped at 365
  });

  it('calculates credit utilization bands (healthy / caution / high / null)', () => {
    const healthy = calculateCreditUtilization(
      makeDebt({ id: 'u1', name: 'A', creditLimit: 50000, remainingBalance: 15000 })
    );
    expect(healthy).toEqual({
      limit: 50000,
      used: 15000,
      available: 35000,
      usagePct: 30,
      status: 'healthy',
    });

    const caution = calculateCreditUtilization(
      makeDebt({ id: 'u2', name: 'B', creditLimit: 50000, remainingBalance: 30000 })
    );
    expect(caution?.usagePct).toBe(60);
    expect(caution?.status).toBe('caution');

    const high = calculateCreditUtilization(
      makeDebt({ id: 'u3', name: 'C', creditLimit: 50000, remainingBalance: 45000 })
    );
    expect(high?.usagePct).toBe(90);
    expect(high?.status).toBe('high');

    const noLimit = calculateCreditUtilization(
      makeDebt({ id: 'u4', name: 'D', creditLimit: undefined })
    );
    expect(noLimit).toBeNull();
  });

  it('aggregates portfolio interest summary ranked by APR with paid interest totals', () => {
    const debts: DebtItem[] = [
      makeDebt({
        id: 'd-cc',
        name: 'บัตรเครดิต 16%',
        debtType: 'credit_card',
        remainingBalance: 20000,
        interestRateAPR: 16,
        minPaymentPct: 8,
        minPaymentFloor: 500,
        paymentHistory: [
          {
            id: 'p1',
            date: '2026-09-25',
            totalPaid: 3000,
            interestPaid: 250,
            feePaid: 0,
            principalPaid: 2750,
            balanceAfter: 20000,
          },
        ],
      }),
      makeDebt({
        id: 'd-nano',
        name: 'SEasyCash Nano 33%',
        debtType: 'personal_loan',
        remainingBalance: 10000,
        interestRateAPR: 33,
        paymentHistory: [
          {
            id: 'p2',
            date: '2026-10-05',
            totalPaid: 2000,
            interestPaid: 271.23,
            feePaid: 0,
            principalPaid: 1728.77,
            balanceAfter: 10000,
          },
        ],
      }),
      makeDebt({
        id: 'd-umay',
        name: 'Umay+ 25%',
        debtType: 'cash_card',
        remainingBalance: 30000,
        interestRateAPR: 25,
        minPaymentPct: 3,
        minPaymentFloor: 200,
        paymentHistory: [
          {
            id: 'p3',
            date: '2026-10-02',
            totalPaid: 900,
            interestPaid: 616.44,
            feePaid: 0,
            principalPaid: 283.56,
            balanceAfter: 30000,
          },
        ],
      }),
      makeDebt({
        id: 'd-zero',
        name: 'ผ่อน 0%',
        debtType: 'installment_0',
        remainingBalance: 12000,
        interestRateAPR: 0,
        isZeroPercent: true,
      }),
    ];

    const summary = calculatePortfolioInterestSummary(debts, '2026-10');
    expect(summary.rankedByApr.map((d) => d.id)).toEqual(['d-nano', 'd-umay', 'd-cc', 'd-zero']);
    expect(summary.minimumTrapCount).toBe(1); // Umay+ at 3% min
    expect(summary.interestPaidThisMonth).toBe(887.67); // 271.23 + 616.44
    expect(summary.interestPaidAllTime).toBe(1137.67); // + 250 from Sep
    expect(summary.totalDailyInterest).toBe(
      Number(
        (
          calculateDailyInterest(10000, 33) +
          calculateDailyInterest(30000, 25) +
          calculateDailyInterest(20000, 16)
        ).toFixed(2)
      )
    );
    expect(summary.totalMonthlyInterest).toBeGreaterThan(1000);
    expect(summary.totalYearlyInterest).toBeGreaterThan(summary.totalMonthlyInterest * 10);
  });

  it('records debt payments with interest split, paymentHistory, and backward compatibility', () => {
    const created = DebtRepository.create({
      name: 'ยูเมะพลัส',
      debtType: 'cash_card',
      provider: 'ยูเมะพลัส (Umay+)',
      totalAmount: 30000,
      remainingBalance: 30000,
      interestRateAPR: 25,
      monthlyPayment: 2000,
      dueDayOfMonth: 2,
      creditLimit: 50000,
      statementDay: 20,
      minPaymentPct: 3,
      minPaymentFloor: 200,
      lastPaymentDate: '2026-09-02',
    });
    expect(created.success).toBe(true);
    if (!created.success) return;

    // 30 days from 2026-09-02 to 2026-10-02 -> interest = 616.44; fee = 50; paid = 2,000
    // principal = 2000 - 50 - 616.44 = 1333.56; newBalance = 28666.44
    const paid = DebtRepository.recordPayment(created.data.id, 2000, {
      useInterestSplit: true,
      feePaid: 50,
      paymentDate: '2026-10-02',
      note: 'จ่ายเกินขั้นต่ำ',
    });
    expect(paid.success).toBe(true);
    if (!paid.success) return;

    expect(paid.data.remainingBalance).toBe(28666.44);
    expect(paid.data.lastPaymentDate).toBe('2026-10-02');
    expect(paid.data.paymentHistory).toHaveLength(1);
    expect(paid.data.paymentHistory?.[0]).toMatchObject({
      date: '2026-10-02',
      totalPaid: 2000,
      feePaid: 50,
      interestPaid: 616.44,
      principalPaid: 1333.56,
      balanceAfter: 28666.44,
      note: 'จ่ายเกินขั้นต่ำ',
    });

    // Legacy call without options still reduces balance by full amount & records paymentHistory
    const legacy = DebtRepository.recordPayment(created.data.id, 1000);
    expect(legacy.success).toBe(true);
    if (!legacy.success) return;
    expect(legacy.data.remainingBalance).toBe(27666.44);
    expect(legacy.data.paymentHistory).toHaveLength(2);
    expect(legacy.data.paymentHistory?.[1].interestPaid).toBe(0);
    expect(legacy.data.paymentHistory?.[1].principalPaid).toBe(1000);
  });

  it('records variable BNPL payment with interest split while marking targetMonth paid', () => {
    const created = DebtRepository.create({
      name: 'TikTok PayLater',
      debtType: 'bnpl',
      provider: 'TikTok PayLater',
      paymentMode: 'variable',
      monthlySchedule: [
        { month: '2026-10', amount: 2200, isPaid: false },
        { month: '2026-11', amount: 1800, isPaid: false },
      ],
      totalAmount: 4000,
      remainingBalance: 4000,
      interestRateAPR: 25,
      monthlyPayment: 2200,
      dueDayOfMonth: 15,
    });
    expect(created.success).toBe(true);
    if (!created.success) return;

    const paid = DebtRepository.recordPayment(created.data.id, 2200, {
      targetMonth: '2026-10',
      useInterestSplit: true,
      interestPaid: 83.33,
      paymentDate: '2026-10-15',
    });
    expect(paid.success).toBe(true);
    if (!paid.success) return;

    expect(paid.data.monthlySchedule[0].isPaid).toBe(true);
    expect(paid.data.monthlySchedule[0].paidAt).toBe('2026-10-15');
    expect(paid.data.remainingBalance).toBe(1800);
    expect(paid.data.paymentHistory).toHaveLength(1);
    expect(paid.data.paymentHistory?.[0]).toMatchObject({
      targetMonth: '2026-10',
      interestPaid: 83.33,
      principalPaid: 2116.67,
      balanceAfter: 1800,
    });
  });

  it('records cash-card drawdowns, bumps totalAmount when needed, and reactivates closed debts', () => {
    const created = DebtRepository.create({
      name: 'ยูเมะพลัส',
      debtType: 'cash_card',
      totalAmount: 10000,
      remainingBalance: 10000,
      interestRateAPR: 25,
      monthlyPayment: 1000,
      dueDayOfMonth: 2,
      creditLimit: 50000,
    });
    expect(created.success).toBe(true);
    if (!created.success) return;

    // Close debt completely first
    const closed = DebtRepository.recordPayment(created.data.id, 10000);
    expect(closed.success && !closed.data.isActive).toBe(true);

    // Drawdown reactivates it and updates balance + totalAmount + drawdownHistory
    const draw = DebtRepository.recordDrawdown(created.data.id, 15000, {
      date: '2026-10-20',
      note: 'กดเงินฉุกเฉิน',
    });
    expect(draw.success).toBe(true);
    if (!draw.success) return;

    expect(draw.data.isActive).toBe(true);
    expect(draw.data.remainingBalance).toBe(15000);
    expect(draw.data.totalAmount).toBe(15000);
    expect(draw.data.drawdownHistory).toHaveLength(1);
    expect(draw.data.drawdownHistory?.[0]).toMatchObject({
      date: '2026-10-20',
      amount: 15000,
      balanceAfter: 15000,
      note: 'กดเงินฉุกเฉิน',
    });

    // Reject invalid drawdown amount
    expect(DebtRepository.recordDrawdown(created.data.id, 0).success).toBe(false);
    expect(DebtRepository.recordDrawdown(created.data.id, -500).success).toBe(false);
  });

  it('preserves paymentHistory, drawdownHistory, and Thai debt fields across Backup v2 round-trip and Sync schema', () => {
    const created = DebtRepository.create({
      name: 'ยูเมะพลัส Backup Test',
      debtType: 'cash_card',
      provider: 'ยูเมะพลัส (Umay+)',
      totalAmount: 20000,
      remainingBalance: 20000,
      interestRateAPR: 25,
      monthlyPayment: 1500,
      dueDayOfMonth: 2,
      creditLimit: 40000,
      statementDay: 18,
      minPaymentPct: 3,
      minPaymentFloor: 200,
      lastPaymentDate: '2026-09-02',
    });
    expect(created.success).toBe(true);
    if (!created.success) return;

    DebtRepository.recordPayment(created.data.id, 2000, {
      useInterestSplit: true,
      interestPaid: 410.96,
      feePaid: 0,
      paymentDate: '2026-10-02',
      note: 'รอบ ต.ค.',
    });
    DebtRepository.recordDrawdown(created.data.id, 5000, {
      date: '2026-10-10',
      note: 'กดเพิ่ม',
    });

    const beforeDebts = DebtRepository.getAll();
    const backup = BackupRestoreService.exportBackup([], DEFAULT_CATEGORIES, [], [], {
      debts: beforeDebts,
    });
    const json = JSON.stringify(backup);

    StorageService.clear();
    const parsed = BackupRestoreService.validateAndParseBackup(json);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const restored = BackupRestoreService.restoreBackup(parsed.data);
    expect(restored.success).toBe(true);

    const afterDebts = DebtRepository.getAll();
    expect(afterDebts).toHaveLength(1);
    const d = afterDebts[0];
    expect(d.debtType).toBe('cash_card');
    expect(d.creditLimit).toBe(40000);
    expect(d.statementDay).toBe(18);
    expect(d.minPaymentPct).toBe(3);
    expect(d.minPaymentFloor).toBe(200);
    expect(d.lastPaymentDate).toBe('2026-10-02');
    expect(d.paymentHistory).toHaveLength(1);
    expect(d.paymentHistory?.[0].interestPaid).toBe(410.96);
    expect(d.drawdownHistory).toHaveLength(1);
    expect(d.drawdownHistory?.[0].amount).toBe(5000);

    // Sync WorkspaceSnapshotSchema also validates the new cash_card debt + histories cleanly
    const syncParsed = WorkspaceSnapshotSchema.safeParse({
      categories: DEFAULT_CATEGORIES,
      transactions: [],
      budgets: [],
      savingsGoals: [],
      debts: afterDebts,
      plannerTasks: [],
      recurringTransactions: [],
      salaryPlan: {
        baseSalary: 30000,
        preset: '50_30_20',
        needsPercentage: 50,
        debtPercentage: 0,
        wantsPercentage: 30,
        savingsPercentage: 20,
      },
      sensorySettings: { soundEnabled: true, hapticEnabled: true, tiltEnabled: true, volume: 0.5 },
      theme: 'light',
    });
    expect(syncParsed.success).toBe(true);
  });

  it('exposes all 5 Thai product presets and keeps UpdateDebtDTOSchema default-free', () => {
    expect(THAI_DEBT_PRODUCT_PRESETS.map((p) => p.key)).toEqual([
      'umay_plus',
      'seasycash',
      'spaylater',
      'tiktok_paylater',
      'credit_card',
    ]);

    // Zod v4 partial update MUST NOT inject defaults for omitted fields
    const parsed = UpdateDebtDTOSchema.parse({ name: 'Renamed' });
    expect(parsed).toEqual({ name: 'Renamed' });
  });

  it('exports cash_card label and daily/monthly/paid interest columns to Excel', async () => {
    const umay = makeDebt({
      id: 'excel-umay',
      name: 'ยูเมะพลัส',
      debtType: 'cash_card',
      remainingBalance: 30000,
      interestRateAPR: 25,
      paymentHistory: [
        {
          id: 'p1',
          date: '2026-10-02',
          totalPaid: 2000,
          interestPaid: 616.44,
          feePaid: 0,
          principalPaid: 1383.56,
          balanceAfter: 30000,
        },
      ],
    });

    const blob = await ExcelExportService.generateExcelBlob({
      summary: {
        totalIncome: 0,
        totalExpense: 0,
        netBalance: 0,
        transactionCount: 0,
        incomeCount: 0,
        expenseCount: 0,
      },
      incomeTransactions: [],
      expenseTransactions: [],
      categoryBreakdown: [],
      filterInfo: {
        periodLabel: 'ทั้งหมด',
        dateRangeLabel: '2026-10-01 ถึง 2026-10-31',
        generatedAt: '2026-10-31 12:00',
      },
      debts: [umay],
    });

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await blob.arrayBuffer());
    const sheet = wb.getWorksheet('หนี้สินและผ่อนชำระ')!;
    expect(sheet.getRow(4).getCell(3).value).toBe('บัตรกดเงินสด');
    expect(sheet.getRow(4).getCell(11).value).toBe(20.55);
    expect(sheet.getRow(4).getCell(12).value).toBe(616.44);
    expect(sheet.getRow(4).getCell(13).value).toBe(616.44);
  });
});
