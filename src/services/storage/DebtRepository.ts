import { z } from 'zod';
import {
  DebtDrawdownRecord,
  DebtPaymentRecord,
  DebtItem,
  DebtItemSchema,
  DebtMonthlyScheduleItem,
  CreateDebtDTO,
  CreateDebtDTOSchema,
  UpdateDebtDTO,
  UpdateDebtDTOSchema,
  recomputeVariableDebtTotals,
} from '../../types/debt';
import { StorageResult } from '../../types/storage';
import { calculateDaysSinceDate, calculatePaymentSplit } from '../analytics/DebtInterestEngine';
import { StorageService } from './StorageService';
import { STORAGE_KEYS } from '../../constants/storageKeys';
import {
  generateId,
  getTodayDateString,
  isValidCalendarDate,
  isValidMonthString,
  round2,
} from '../../utils/dateUtils';

const DebtListSchema = z.array(DebtItemSchema);

/** Keep localStorage bounded: only the latest N history entries are retained per debt. */
const MAX_PAYMENT_HISTORY = 500;

export interface RecordDebtPaymentOptions {
  targetMonth?: string;
  interestPaid?: number;
  feePaid?: number;
  paymentDate?: string;
  note?: string;
  useInterestSplit?: boolean;
}

export interface RecordDebtDrawdownOptions {
  date?: string;
  note?: string;
}

function normalizeMonthlySchedule(
  schedule: DebtMonthlyScheduleItem[]
): DebtMonthlyScheduleItem[] {
  const byMonth = new Map<string, DebtMonthlyScheduleItem>();
  for (const item of schedule) {
    const trimmedNote = item.note?.trim();
    byMonth.set(item.month, {
      month: item.month,
      amount: round2(Math.max(0, item.amount)),
      isPaid: Boolean(item.isPaid),
      ...(item.paidAt ? { paidAt: item.paidAt } : {}),
      ...(trimmedNote ? { note: trimmedNote } : {}),
    });
  }
  return Array.from(byMonth.values()).sort((a, b) => a.month.localeCompare(b.month));
}

function resolveNullable<T>(next: T | null | undefined, current: T | undefined): T | undefined {
  if (next === null) return undefined;
  return next !== undefined ? next : current;
}

export class DebtRepository {
  public static getAll(): DebtItem[] {
    const list = StorageService.getCollectionSafe(STORAGE_KEYS.DEBTS, DebtItemSchema);
    return list
      .map((d) => ({
        ...d,
        paymentHistory: d.paymentHistory ?? [],
        drawdownHistory: d.drawdownHistory ?? [],
      }))
      .sort((a, b) => {
        if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
        if (a.dueDayOfMonth !== b.dueDayOfMonth) return a.dueDayOfMonth - b.dueDayOfMonth;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }

  public static getById(id: string): DebtItem | undefined {
    return this.getAll().find((d) => d.id === id);
  }

  public static create(dto: CreateDebtDTO): StorageResult<DebtItem> {
    const validation = CreateDebtDTOSchema.safeParse(dto);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลหนี้สินไม่ถูกต้อง',
          details: validation.error.issues,
        },
      };
    }

    const data = validation.data;
    const now = new Date().toISOString();
    const isZeroPercent =
      dto.isZeroPercent !== undefined
        ? data.isZeroPercent
        : data.debtType === 'installment_0';

    const paymentMode = data.paymentMode;
    const normalizedSchedule = normalizeMonthlySchedule(data.monthlySchedule);
    const trimmedProvider = data.provider?.trim();

    let totalAmount = round2(data.totalAmount);
    let remainingBalance = round2(data.remainingBalance);
    let monthlyPayment = round2(data.monthlyPayment);
    let remainingMonths = data.remainingMonths;
    let totalMonths = data.totalMonths;

    if (paymentMode === 'variable' && normalizedSchedule.length > 0) {
      const totals = recomputeVariableDebtTotals(normalizedSchedule);
      if (totals.totalAmount > totalAmount) {
        totalAmount = totals.totalAmount;
      }
      remainingBalance = totals.remainingBalance;
      monthlyPayment = totals.nextMonthlyPayment;
      remainingMonths =
        dto.remainingMonths !== undefined ? data.remainingMonths : totals.remainingMonths;
      totalMonths =
        dto.totalMonths !== undefined
          ? data.totalMonths
          : totals.totalMonths > 0
            ? totals.totalMonths
            : undefined;
    }

    const newDebt: DebtItem = {
      id: generateId(),
      name: data.name.trim(),
      debtType: data.debtType,
      ...(trimmedProvider ? { provider: trimmedProvider } : {}),
      paymentMode,
      monthlySchedule: normalizedSchedule,
      totalAmount,
      remainingBalance,
      interestRateAPR: isZeroPercent ? 0 : round2(data.interestRateAPR),
      monthlyPayment,
      dueDayOfMonth: data.dueDayOfMonth,
      remainingMonths,
      totalMonths,
      isZeroPercent,
      isActive: remainingBalance > 0 ? data.isActive : false,
      notes: data.notes !== undefined ? data.notes.trim() : undefined,
      ...(data.creditLimit !== undefined ? { creditLimit: round2(data.creditLimit) } : {}),
      ...(data.statementDay !== undefined ? { statementDay: data.statementDay } : {}),
      ...(data.minPaymentPct !== undefined ? { minPaymentPct: data.minPaymentPct } : {}),
      ...(data.minPaymentFloor !== undefined
        ? { minPaymentFloor: round2(data.minPaymentFloor) }
        : {}),
      ...(data.lastPaymentDate !== undefined ? { lastPaymentDate: data.lastPaymentDate } : {}),
      paymentHistory: data.paymentHistory,
      drawdownHistory: data.drawdownHistory,
      createdAt: now,
      updatedAt: now,
    };

    const fullValidation = DebtItemSchema.safeParse(newDebt);
    if (!fullValidation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลหนี้สินไม่ผ่านการตรวจสอบ',
          details: fullValidation.error.issues,
        },
      };
    }

    const list = this.getAll();
    const updatedList = [fullValidation.data, ...list];
    const saveRes = StorageService.setItem(STORAGE_KEYS.DEBTS, updatedList);
    if (!saveRes.success) {
      return saveRes;
    }

    return { success: true, data: fullValidation.data };
  }

  public static update(id: string, dto: UpdateDebtDTO): StorageResult<DebtItem> {
    const validation = UpdateDebtDTOSchema.safeParse(dto);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลแก้ไขหนี้สินไม่ถูกต้อง',
          details: validation.error.issues,
        },
      };
    }

    const list = this.getAll();
    const index = list.findIndex((d) => d.id === id);
    if (index === -1) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบรายการหนี้สินที่ต้องการแก้ไข',
        },
      };
    }

    const current = list[index];
    const data = validation.data;

    const nextPaymentMode = data.paymentMode !== undefined ? data.paymentMode : current.paymentMode;
    const nextSchedule =
      data.monthlySchedule !== undefined
        ? normalizeMonthlySchedule(data.monthlySchedule)
        : current.monthlySchedule;

    const shouldRecomputeFromSchedule =
      nextPaymentMode === 'variable' &&
      nextSchedule.length > 0 &&
      (data.monthlySchedule !== undefined || data.paymentMode === 'variable');

    const scheduleTotals = shouldRecomputeFromSchedule
      ? recomputeVariableDebtTotals(nextSchedule)
      : null;

    const nextRemainingBalance =
      data.remainingBalance !== undefined
        ? round2(data.remainingBalance)
        : scheduleTotals
          ? scheduleTotals.remainingBalance
          : current.remainingBalance;

    const nextMonthlyPayment =
      data.monthlyPayment !== undefined
        ? round2(data.monthlyPayment)
        : scheduleTotals
          ? scheduleTotals.nextMonthlyPayment
          : current.monthlyPayment;

    const nextRemainingMonths =
      data.remainingMonths === null
        ? undefined
        : data.remainingMonths !== undefined
          ? data.remainingMonths
          : scheduleTotals
            ? scheduleTotals.remainingMonths
            : current.remainingMonths;

    const nextTotalMonths =
      data.totalMonths === null
        ? undefined
        : data.totalMonths !== undefined
          ? data.totalMonths
          : scheduleTotals && scheduleTotals.totalMonths > 0
            ? scheduleTotals.totalMonths
            : current.totalMonths;

    const nextTotalAmount =
      data.totalAmount !== undefined
        ? round2(data.totalAmount)
        : scheduleTotals && scheduleTotals.totalAmount > current.totalAmount
          ? scheduleTotals.totalAmount
          : current.totalAmount;

    const nextIsActive =
      data.isActive !== undefined
        ? data.isActive
        : scheduleTotals
          ? nextRemainingBalance > 0
          : current.isActive;

    const nextProvider =
      data.provider === null
        ? undefined
        : data.provider !== undefined
          ? data.provider.trim() || undefined
          : current.provider;

    const updated: DebtItem = {
      ...current,
      name: data.name !== undefined ? data.name.trim() : current.name,
      debtType: data.debtType !== undefined ? data.debtType : current.debtType,
      provider: nextProvider,
      paymentMode: nextPaymentMode,
      monthlySchedule: nextSchedule,
      totalAmount: nextTotalAmount,
      remainingBalance: nextRemainingBalance,
      interestRateAPR:
        data.interestRateAPR !== undefined ? round2(data.interestRateAPR) : current.interestRateAPR,
      monthlyPayment: nextMonthlyPayment,
      dueDayOfMonth:
        data.dueDayOfMonth !== undefined ? data.dueDayOfMonth : current.dueDayOfMonth,
      remainingMonths: nextRemainingMonths,
      totalMonths: nextTotalMonths,
      isZeroPercent:
        data.isZeroPercent !== undefined ? data.isZeroPercent : current.isZeroPercent,
      isActive: nextIsActive,
      notes:
        data.notes === null
          ? undefined
          : data.notes !== undefined
            ? data.notes.trim()
            : current.notes,
      creditLimit: resolveNullable(data.creditLimit, current.creditLimit),
      statementDay: resolveNullable(data.statementDay, current.statementDay),
      minPaymentPct: resolveNullable(data.minPaymentPct, current.minPaymentPct),
      minPaymentFloor: resolveNullable(data.minPaymentFloor, current.minPaymentFloor),
      lastPaymentDate: resolveNullable(data.lastPaymentDate, current.lastPaymentDate),
      paymentHistory: data.paymentHistory ?? current.paymentHistory ?? [],
      drawdownHistory: data.drawdownHistory ?? current.drawdownHistory ?? [],
      updatedAt: new Date().toISOString(),
    };

    const fullValidation = DebtItemSchema.safeParse(updated);
    if (!fullValidation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลหนี้สินที่แก้ไขไม่ถูกต้อง',
          details: fullValidation.error.issues,
        },
      };
    }

    list[index] = fullValidation.data;
    const saveRes = StorageService.setItem(STORAGE_KEYS.DEBTS, list);
    if (!saveRes.success) {
      return saveRes;
    }

    return { success: true, data: fullValidation.data };
  }

  public static delete(id: string): StorageResult<boolean> {
    const list = this.getAll();
    const filtered = list.filter((d) => d.id !== id);
    if (filtered.length === list.length) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบรายการหนี้สินที่ต้องการลบ',
        },
      };
    }

    return StorageService.setItem(STORAGE_KEYS.DEBTS, filtered);
  }

  /**
   * Record a payment against a debt.
   *
   * Backward compatible: `recordPayment(id, amount)` and `recordPayment(id, amount, 'YYYY-MM')`
   * keep the legacy behaviour (whole amount reduces the balance, interestPaid = 0) while still
   * appending a `paymentHistory` record.
   *
   * With `useInterestSplit` (or explicit `interestPaid` / `feePaid`) the payment is allocated using
   * the BoT order: fees -> accrued interest -> principal, and only the principal portion reduces
   * `remainingBalance` of fixed/revolving debts. Variable debts mark the schedule month as paid
   * but still record the interest / principal split in `paymentHistory`.
   */
  public static recordPayment(
    id: string,
    amount: number,
    optionsOrTargetMonth?: string | RecordDebtPaymentOptions
  ): StorageResult<DebtItem> {
    if (!Number.isFinite(amount) || amount <= 0) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ยอดชำระหนี้ต้องมากกว่า 0',
        },
      };
    }

    const options: RecordDebtPaymentOptions =
      typeof optionsOrTargetMonth === 'string'
        ? { targetMonth: optionsOrTargetMonth }
        : (optionsOrTargetMonth ?? {});

    const debt = this.getById(id);
    if (!debt) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบรายการหนี้สิน',
        },
      };
    }

    const paymentDate = options.paymentDate ?? getTodayDateString();
    if (!isValidCalendarDate(paymentDate)) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'วันที่ชำระหนี้ไม่ถูกต้อง',
        },
      };
    }

    const paidAmount = round2(amount);
    const useSplit =
      options.useInterestSplit === true ||
      options.interestPaid !== undefined ||
      options.feePaid !== undefined;

    let feePaid = 0;
    let interestPaid = 0;
    let principalPaid = round2(Math.min(debt.remainingBalance, paidAmount));
    if (useSplit) {
      const split = calculatePaymentSplit(debt.remainingBalance, debt.interestRateAPR, paidAmount, {
        days: calculateDaysSinceDate(debt.lastPaymentDate, paymentDate),
        customInterest: options.interestPaid,
        feePaid: options.feePaid,
        isZeroPercent: debt.isZeroPercent,
      });
      feePaid = split.feePaid;
      interestPaid = split.interestPaid;
      principalPaid = split.principalPaid;
    }

    const validTargetMonth =
      options.targetMonth && isValidMonthString(options.targetMonth)
        ? options.targetMonth
        : undefined;
    const trimmedNote = options.note?.trim().slice(0, 120);

    const buildRecord = (balanceAfter: number, resolvedMonth?: string): DebtPaymentRecord => ({
      id: generateId(),
      date: paymentDate,
      totalPaid: paidAmount,
      interestPaid,
      feePaid,
      principalPaid,
      balanceAfter: Math.max(0, round2(balanceAfter)),
      ...(resolvedMonth ? { targetMonth: resolvedMonth } : {}),
      ...(trimmedNote ? { note: trimmedNote } : {}),
    });
    const nextHistory = (record: DebtPaymentRecord): DebtPaymentRecord[] =>
      [...(debt.paymentHistory ?? []), record].slice(-MAX_PAYMENT_HISTORY);

    if (debt.paymentMode === 'variable' && debt.monthlySchedule.length > 0) {
      const sortedSchedule = normalizeMonthlySchedule(debt.monthlySchedule);

      let targetIdx = validTargetMonth
        ? sortedSchedule.findIndex((item) => item.month === validTargetMonth && !item.isPaid)
        : -1;

      if (targetIdx === -1) {
        targetIdx = sortedSchedule.findIndex((item) => !item.isPaid && item.amount > 0);
      }

      if (targetIdx !== -1) {
        const entry = sortedSchedule[targetIdx];
        const entryAmount = round2(entry.amount);
        const nextSchedule = sortedSchedule.map((item, idx) => {
          if (idx !== targetIdx) return item;
          if (paidAmount + 0.009 >= entryAmount) {
            return {
              ...item,
              isPaid: true,
              paidAt: paymentDate,
            };
          }
          return {
            ...item,
            amount: round2(Math.max(0, entryAmount - paidAmount)),
          };
        });

        const totals = recomputeVariableDebtTotals(nextSchedule);
        return this.update(id, {
          monthlySchedule: nextSchedule,
          remainingBalance: totals.remainingBalance,
          remainingMonths: totals.remainingMonths,
          monthlyPayment: totals.nextMonthlyPayment,
          isActive: totals.remainingBalance > 0,
          lastPaymentDate: paymentDate,
          paymentHistory: nextHistory(
            buildRecord(totals.remainingBalance, validTargetMonth ?? entry.month)
          ),
        });
      }
    }

    const nextBalance = Math.max(0, round2(debt.remainingBalance - principalPaid));
    const nextRemainingMonths =
      debt.remainingMonths !== undefined
        ? nextBalance === 0
          ? 0
          : Math.max(0, debt.remainingMonths - 1)
        : undefined;

    return this.update(id, {
      remainingBalance: nextBalance,
      remainingMonths: nextRemainingMonths,
      isActive: nextBalance === 0 ? false : debt.isActive,
      lastPaymentDate: paymentDate,
      paymentHistory: nextHistory(buildRecord(nextBalance, validTargetMonth)),
    });
  }

  /**
   * Record a new drawdown (e.g. cash-card withdrawal / extra BNPL purchase) that increases the balance.
   */
  public static recordDrawdown(
    id: string,
    amount: number,
    options: RecordDebtDrawdownOptions = {}
  ): StorageResult<DebtItem> {
    if (!Number.isFinite(amount) || amount <= 0) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ยอดกดเงิน/ใช้วงเงินต้องมากกว่า 0',
        },
      };
    }

    const debt = this.getById(id);
    if (!debt) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบรายการหนี้สิน',
        },
      };
    }

    const date = options.date ?? getTodayDateString();
    if (!isValidCalendarDate(date)) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'วันที่กดเงิน/ใช้วงเงินไม่ถูกต้อง',
        },
      };
    }

    const drawAmount = round2(amount);
    const newBalance = round2(debt.remainingBalance + drawAmount);
    const trimmedNote = options.note?.trim().slice(0, 120);
    const record: DebtDrawdownRecord = {
      id: generateId(),
      date,
      amount: drawAmount,
      balanceAfter: newBalance,
      ...(trimmedNote ? { note: trimmedNote } : {}),
    };

    return this.update(id, {
      remainingBalance: newBalance,
      totalAmount: Math.max(debt.totalAmount, newBalance),
      isActive: true,
      drawdownHistory: [...(debt.drawdownHistory ?? []), record].slice(-MAX_PAYMENT_HISTORY),
    });
  }

  public static bulkSet(debts: DebtItem[]): StorageResult<boolean> {
    const validation = DebtListSchema.safeParse(debts);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ชุดข้อมูลหนี้สินไม่ถูกต้อง',
          details: validation.error.issues,
        },
      };
    }

    const normalized = validation.data.map((d) => ({
      ...d,
      ...(d.provider?.trim() ? { provider: d.provider.trim() } : { provider: undefined }),
      monthlySchedule: normalizeMonthlySchedule(d.monthlySchedule),
      totalAmount: round2(d.totalAmount),
      remainingBalance: round2(d.remainingBalance),
      interestRateAPR: round2(d.interestRateAPR),
      monthlyPayment: round2(d.monthlyPayment),
      paymentHistory: d.paymentHistory ?? [],
      drawdownHistory: d.drawdownHistory ?? [],
    }));

    return StorageService.setItem(STORAGE_KEYS.DEBTS, normalized);
  }
}
