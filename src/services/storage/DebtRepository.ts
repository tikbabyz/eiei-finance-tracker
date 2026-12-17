import { z } from 'zod';
import {
  DebtItem,
  DebtItemSchema,
  CreateDebtDTO,
  CreateDebtDTOSchema,
  UpdateDebtDTO,
  UpdateDebtDTOSchema,
} from '../../types/debt';
import { StorageResult } from '../../types/storage';
import { StorageService } from './StorageService';
import { STORAGE_KEYS } from '../../constants/storageKeys';
import { generateId, round2 } from '../../utils/dateUtils';

const DebtListSchema = z.array(DebtItemSchema);

export class DebtRepository {
  public static getAll(): DebtItem[] {
    const list = StorageService.getCollectionSafe(STORAGE_KEYS.DEBTS, DebtItemSchema);
    return [...list].sort((a, b) => {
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

    const newDebt: DebtItem = {
      id: generateId(),
      name: data.name.trim(),
      debtType: data.debtType,
      totalAmount: round2(data.totalAmount),
      remainingBalance: round2(data.remainingBalance),
      interestRateAPR: isZeroPercent ? 0 : round2(data.interestRateAPR),
      monthlyPayment: round2(data.monthlyPayment),
      dueDayOfMonth: data.dueDayOfMonth,
      remainingMonths: data.remainingMonths,
      totalMonths: data.totalMonths,
      isZeroPercent,
      isActive: data.remainingBalance > 0 ? data.isActive : false,
      notes: data.notes !== undefined ? data.notes.trim() : undefined,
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

    const updated: DebtItem = {
      ...current,
      name: data.name !== undefined ? data.name.trim() : current.name,
      debtType: data.debtType !== undefined ? data.debtType : current.debtType,
      totalAmount: data.totalAmount !== undefined ? round2(data.totalAmount) : current.totalAmount,
      remainingBalance:
        data.remainingBalance !== undefined ? round2(data.remainingBalance) : current.remainingBalance,
      interestRateAPR:
        data.interestRateAPR !== undefined ? round2(data.interestRateAPR) : current.interestRateAPR,
      monthlyPayment:
        data.monthlyPayment !== undefined ? round2(data.monthlyPayment) : current.monthlyPayment,
      dueDayOfMonth:
        data.dueDayOfMonth !== undefined ? data.dueDayOfMonth : current.dueDayOfMonth,
      remainingMonths:
        data.remainingMonths === null
          ? undefined
          : data.remainingMonths !== undefined
            ? data.remainingMonths
            : current.remainingMonths,
      totalMonths:
        data.totalMonths === null
          ? undefined
          : data.totalMonths !== undefined
            ? data.totalMonths
            : current.totalMonths,
      isZeroPercent:
        data.isZeroPercent !== undefined ? data.isZeroPercent : current.isZeroPercent,
      isActive: data.isActive !== undefined ? data.isActive : current.isActive,
      notes:
        data.notes === null
          ? undefined
          : data.notes !== undefined
            ? data.notes.trim()
            : current.notes,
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
   * Record a payment against a debt, reducing remainingBalance (clamped at 0),
   * decrementing remainingMonths when tracked, and marking inactive when fully paid off.
   */
  public static recordPayment(id: string, amount: number): StorageResult<DebtItem> {
    if (!Number.isFinite(amount) || amount <= 0) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ยอดชำระหนี้ต้องมากกว่า 0',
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

    const nextBalance = Math.max(0, round2(debt.remainingBalance - round2(amount)));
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
      totalAmount: round2(d.totalAmount),
      remainingBalance: round2(d.remainingBalance),
      interestRateAPR: round2(d.interestRateAPR),
      monthlyPayment: round2(d.monthlyPayment),
    }));

    return StorageService.setItem(STORAGE_KEYS.DEBTS, normalized);
  }
}
