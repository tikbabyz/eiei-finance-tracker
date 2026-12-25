import type { DebtItem } from '../../types/debt';
import { getCurrentMonthString, getTodayDateString, parseLocalDate, round2 } from '../../utils/dateUtils';

/**
 * Thai debt interest engine (pure, no side effects).
 *
 * Standard Bank of Thailand (BoT) daily-reducing formula:
 *   interest = principal * (APR / 100) * days / 365
 * BoT payment allocation order: 1) fees -> 2) accrued interest -> 3) principal.
 */

const MS_PER_DAY = 86_400_000;
const DEFAULT_DAYS = 30;
const MIN_TRAP_INTEREST_SHARE_AT_MIN = 0.4;
const SPLIT_TRAP_INTEREST_SHARE_PCT = 45;

export interface MinimumPaymentInfo {
  amount: number;
  pctUsed?: number;
  floorUsed?: number;
  isMinTrap: boolean;
  monthlyInterest: number;
  principalReductionAtMin: number;
  warningText?: string;
}

export interface PaymentSplitOptions {
  days?: number;
  customInterest?: number;
  feePaid?: number;
  isZeroPercent?: boolean;
}

export interface PaymentSplitResult {
  totalPaid: number;
  accruedInterest: number;
  feePaid: number;
  interestPaid: number;
  principalPaid: number;
  /** Money left over after fee + interest + principal were fully covered (overpayment). */
  unapplied: number;
  newBalance: number;
  interestSharePct: number;
  coversInterest: boolean;
  isMinimumTrap: boolean;
}

export interface CreditUtilizationInfo {
  limit: number;
  used: number;
  available: number;
  usagePct: number;
  status: 'healthy' | 'caution' | 'high';
}

export interface RankedDebtInterest {
  id: string;
  name: string;
  apr: number;
  remainingBalance: number;
  dailyInterest: number;
  monthlyInterest: number;
  isMinimumTrap: boolean;
  recommendedAction: string;
}

export interface PortfolioInterestSummary {
  totalDailyInterest: number;
  totalMonthlyInterest: number;
  totalYearlyInterest: number;
  interestPaidThisMonth: number;
  interestPaidAllTime: number;
  rankedByApr: RankedDebtInterest[];
  minimumTrapCount: number;
}

function effectiveApr(debt: DebtItem): number {
  return debt.isZeroPercent ? 0 : Math.max(0, debt.interestRateAPR);
}

export function calculateDailyInterest(remainingBalance: number, aprPct: number): number {
  return round2((Math.max(0, remainingBalance) * (Math.max(0, aprPct) / 100)) / 365);
}

export function calculateAccruedInterest(
  remainingBalance: number,
  aprPct: number,
  days = DEFAULT_DAYS
): number {
  return round2(
    (Math.max(0, remainingBalance) * (Math.max(0, aprPct) / 100) * Math.max(0, days)) / 365
  );
}

/**
 * Whole days between two YYYY-MM-DD dates, clamped to 1..365.
 * Falls back to 30 when `fromDateStr` is missing, invalid, or in the future.
 */
export function calculateDaysSinceDate(
  fromDateStr: string | undefined,
  toDateStr: string = getTodayDateString()
): number {
  if (!fromDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(fromDateStr)) return DEFAULT_DAYS;
  const from = parseLocalDate(fromDateStr).getTime();
  const to = parseLocalDate(toDateStr).getTime();
  if (!Number.isFinite(from) || !Number.isFinite(to)) return DEFAULT_DAYS;
  const diff = Math.round((to - from) / MS_PER_DAY);
  if (diff < 0) return DEFAULT_DAYS;
  return Math.min(365, Math.max(1, diff));
}

function defaultMinPaymentRule(debt: DebtItem): { pct?: number; floor?: number } {
  if (debt.debtType === 'cash_card') return { pct: 3, floor: 200 };
  if (debt.debtType === 'credit_card') return { pct: 8, floor: 500 };
  return {};
}

export function calculateMinimumPayment(debt: DebtItem): MinimumPaymentInfo {
  const balance = round2(Math.max(0, debt.remainingBalance));
  const monthlyInterest = calculateAccruedInterest(balance, effectiveApr(debt), DEFAULT_DAYS);

  if (balance <= 0) {
    return {
      amount: 0,
      isMinTrap: false,
      monthlyInterest: 0,
      principalReductionAtMin: 0,
    };
  }

  const defaults = defaultMinPaymentRule(debt);
  const pctUsed = debt.minPaymentPct ?? defaults.pct;
  const floorUsed = debt.minPaymentFloor ?? defaults.floor;
  const hasRule = pctUsed !== undefined || floorUsed !== undefined;

  const rawMin = hasRule
    ? Math.max(balance * ((pctUsed ?? 0) / 100), floorUsed ?? 0)
    : Math.max(0, debt.monthlyPayment);
  const amount = round2(Math.min(rawMin, balance + monthlyInterest));
  const principalReductionAtMin = round2(amount - monthlyInterest);

  const isMinTrap =
    monthlyInterest > 0 &&
    amount > 0 &&
    (monthlyInterest / amount >= MIN_TRAP_INTEREST_SHARE_AT_MIN || principalReductionAtMin <= 0);

  const result: MinimumPaymentInfo = {
    amount,
    isMinTrap,
    monthlyInterest,
    principalReductionAtMin,
  };
  if (pctUsed !== undefined) result.pctUsed = pctUsed;
  if (floorUsed !== undefined) result.floorUsed = floorUsed;

  if (isMinTrap) {
    const sharePct = amount > 0 ? Math.round((monthlyInterest / amount) * 100) : 100;
    result.warningText =
      principalReductionAtMin <= 0
        ? `จ่ายขั้นต่ำ ฿${amount.toLocaleString('th-TH')} ไม่พอตัดเงินต้น (ดอกเบี้ย ~฿${monthlyInterest.toLocaleString('th-TH')}/เดือน) หนี้จะไม่ลดลง`
        : `จ่ายขั้นต่ำ ฿${amount.toLocaleString('th-TH')} ถูกหักเป็นดอกเบี้ย ~${sharePct}% ตัดเงินต้นได้เพียง ฿${principalReductionAtMin.toLocaleString('th-TH')}`;
  }

  return result;
}

/**
 * Splits a payment using the BoT legal allocation order: fees -> accrued interest -> principal.
 */
export function calculatePaymentSplit(
  remainingBalance: number,
  aprPct: number,
  totalPaid: number,
  options: PaymentSplitOptions = {}
): PaymentSplitResult {
  const balance = round2(Math.max(0, remainingBalance));
  const paid = round2(Math.max(0, totalPaid));

  const accruedInterest = options.isZeroPercent
    ? 0
    : options.customInterest !== undefined
      ? round2(Math.max(0, options.customInterest))
      : calculateAccruedInterest(balance, aprPct, options.days ?? DEFAULT_DAYS);

  const feeApplied = Math.min(paid, round2(Math.max(0, options.feePaid ?? 0)));
  const afterFee = round2(paid - feeApplied);
  const interestApplied = Math.min(afterFee, accruedInterest);
  const principalApplied = Math.min(balance, round2(afterFee - interestApplied));
  const newBalance = Math.max(0, round2(balance - principalApplied));
  const unapplied = Math.max(0, round2(afterFee - interestApplied - principalApplied));
  const interestSharePct = paid > 0 ? round2((interestApplied / paid) * 100) : 0;
  const coversInterest = afterFee >= accruedInterest;
  const isMinimumTrap =
    paid > 0 &&
    (interestSharePct >= SPLIT_TRAP_INTEREST_SHARE_PCT || principalApplied <= 0) &&
    accruedInterest > 0;

  return {
    totalPaid: paid,
    accruedInterest,
    feePaid: feeApplied,
    interestPaid: round2(interestApplied),
    principalPaid: round2(principalApplied),
    unapplied,
    newBalance,
    interestSharePct,
    coversInterest,
    isMinimumTrap,
  };
}

export function calculateCreditUtilization(debt: DebtItem): CreditUtilizationInfo | null {
  const limit = debt.creditLimit;
  if (!limit || limit <= 0) return null;
  const used = round2(Math.max(0, debt.remainingBalance));
  const available = round2(Math.max(0, limit - used));
  const usagePct = round2((used / limit) * 100);
  const status: CreditUtilizationInfo['status'] =
    usagePct >= 80 ? 'high' : usagePct >= 50 ? 'caution' : 'healthy';
  return { limit: round2(limit), used, available, usagePct, status };
}

function recommendAction(apr: number, isMinTrap: boolean, rank: number): string {
  if (apr <= 0) return 'ผ่อนตามกำหนด (ดอกเบี้ย 0%) ไม่ต้องรีบโปะ';
  if (rank === 0) {
    return isMinTrap
      ? 'โปะหนี้ก้อนนี้ก่อน — ดอกเบี้ยสูงสุดและจ่ายขั้นต่ำไม่ลดเงินต้น'
      : 'โปะหนี้ก้อนนี้ก่อน — ดอกเบี้ยสูงสุด';
  }
  return isMinTrap
    ? 'อย่าจ่ายแค่ขั้นต่ำ — ดอกเบี้ยกินเงินต้น ควรจ่ายเพิ่ม'
    : 'จ่ายตามกำหนด และโปะเพิ่มเมื่อมีเงินเหลือ';
}

export function calculatePortfolioInterestSummary(
  debts: DebtItem[],
  currentMonthStr: string = getCurrentMonthString()
): PortfolioInterestSummary {
  const active = debts.filter((d) => d.isActive && d.remainingBalance > 0);

  let totalDaily = 0;
  let totalMonthly = 0;
  let totalYearly = 0;
  let minimumTrapCount = 0;

  const ranked = active
    .map((debt) => {
      const apr = effectiveApr(debt);
      const dailyInterest = calculateDailyInterest(debt.remainingBalance, apr);
      const monthlyInterest = calculateAccruedInterest(debt.remainingBalance, apr, DEFAULT_DAYS);
      const yearly = calculateAccruedInterest(debt.remainingBalance, apr, 365);
      totalDaily += dailyInterest;
      totalMonthly += monthlyInterest;
      totalYearly += yearly;

      const isMinimumTrap =
        (debt.debtType === 'cash_card' ||
          debt.debtType === 'credit_card' ||
          debt.minPaymentPct !== undefined ||
          debt.minPaymentFloor !== undefined) &&
        calculateMinimumPayment(debt).isMinTrap;
      if (isMinimumTrap) minimumTrapCount += 1;

      return { debt, apr, dailyInterest, monthlyInterest, isMinimumTrap };
    })
    .sort((a, b) => b.apr - a.apr || b.debt.remainingBalance - a.debt.remainingBalance);

  const rankedByApr: RankedDebtInterest[] = ranked.map((item, rank) => ({
    id: item.debt.id,
    name: item.debt.name,
    apr: item.apr,
    remainingBalance: round2(item.debt.remainingBalance),
    dailyInterest: item.dailyInterest,
    monthlyInterest: item.monthlyInterest,
    isMinimumTrap: item.isMinimumTrap,
    recommendedAction: recommendAction(item.apr, item.isMinimumTrap, rank),
  }));

  let interestPaidThisMonth = 0;
  let interestPaidAllTime = 0;
  for (const debt of debts) {
    for (const record of debt.paymentHistory ?? []) {
      interestPaidAllTime += record.interestPaid;
      if (record.date.startsWith(currentMonthStr)) {
        interestPaidThisMonth += record.interestPaid;
      }
    }
  }

  return {
    totalDailyInterest: round2(totalDaily),
    totalMonthlyInterest: round2(totalMonthly),
    totalYearlyInterest: round2(totalYearly),
    interestPaidThisMonth: round2(interestPaidThisMonth),
    interestPaidAllTime: round2(interestPaidAllTime),
    rankedByApr,
    minimumTrapCount,
  };
}

export class DebtInterestEngine {
  public static calculateDailyInterest = calculateDailyInterest;
  public static calculateAccruedInterest = calculateAccruedInterest;
  public static calculateDaysSinceDate = calculateDaysSinceDate;
  public static calculateMinimumPayment = calculateMinimumPayment;
  public static calculatePaymentSplit = calculatePaymentSplit;
  public static calculateCreditUtilization = calculateCreditUtilization;
  public static calculatePortfolioInterestSummary = calculatePortfolioInterestSummary;
}
