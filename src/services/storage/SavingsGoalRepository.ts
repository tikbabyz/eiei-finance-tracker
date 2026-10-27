import { SavingsGoal, CreateSavingsGoalDTO, CreateSavingsGoalSchema, UpdateSavingsGoalDTO, UpdateSavingsGoalSchema } from '../../types/savingsGoal';
import { StorageResult } from '../../types/storage';
import { StorageService } from './StorageService';
import { STORAGE_KEYS } from '../../constants/storageKeys';

export class SavingsGoalRepository {
  public static getAll(): SavingsGoal[] {
    const data = StorageService.getItem<SavingsGoal[]>(STORAGE_KEYS.SAVINGS_GOALS);
    return Array.isArray(data) ? data : [];
  }

  public static getById(id: string): SavingsGoal | undefined {
    return this.getAll().find((g) => g.id === id);
  }

  public static create(dto: CreateSavingsGoalDTO): StorageResult<SavingsGoal> {
    const validation = CreateSavingsGoalSchema.safeParse(dto);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลเป้าหมายการออมเงินไม่ถูกต้อง',
          details: validation.error.issues,
        },
      };
    }

    const data = validation.data;
    const now = new Date().toISOString();
    const newGoal: SavingsGoal = {
      id: crypto.randomUUID(),
      name: data.name.trim(),
      targetAmount: data.targetAmount,
      currentAmount: data.currentAmount ?? 0,
      deadline: data.deadline,
      color: data.color ?? '#10b981',
      icon: data.icon ?? 'PiggyBank',
      notes: data.notes?.trim() ?? '',
      createdAt: now,
      updatedAt: now,
    };

    const list = this.getAll();
    list.unshift(newGoal);

    const saveRes = StorageService.setItem(STORAGE_KEYS.SAVINGS_GOALS, list);
    if (!saveRes.success) {
      return saveRes;
    }

    return { success: true, data: newGoal };
  }

  public static update(id: string, dto: UpdateSavingsGoalDTO): StorageResult<SavingsGoal> {
    const validation = UpdateSavingsGoalSchema.safeParse(dto);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลแก้ไขเป้าหมายการออมเงินไม่ถูกต้อง',
          details: validation.error.issues,
        },
      };
    }

    const data = validation.data;
    const list = this.getAll();
    const index = list.findIndex((g) => g.id === id);
    if (index === -1) {
      return {
        success: false,
        error: { code: 'NOT_FOUND', message: 'ไม่พบเป้าหมายการออมที่ต้องการแก้ไข' },
      };
    }

    const current = list[index];
    const updated: SavingsGoal = {
      ...current,
      name: data.name !== undefined ? data.name.trim() : current.name,
      targetAmount: data.targetAmount !== undefined ? data.targetAmount : current.targetAmount,
      currentAmount: data.currentAmount !== undefined ? data.currentAmount : current.currentAmount,
      deadline: data.deadline !== undefined ? data.deadline : current.deadline,
      color: data.color !== undefined ? data.color : current.color,
      icon: data.icon !== undefined ? data.icon : current.icon,
      notes: data.notes !== undefined ? data.notes.trim() : current.notes,
      updatedAt: new Date().toISOString(),
    };

    list[index] = updated;
    const saveRes = StorageService.setItem(STORAGE_KEYS.SAVINGS_GOALS, list);
    if (!saveRes.success) {
      return saveRes;
    }

    return { success: true, data: updated };
  }

  public static delete(id: string): StorageResult<boolean> {
    const list = this.getAll();
    const filtered = list.filter((g) => g.id !== id);
    return StorageService.setItem(STORAGE_KEYS.SAVINGS_GOALS, filtered);
  }

  public static deposit(id: string, amount: number): StorageResult<SavingsGoal> {
    if (amount <= 0) {
      return {
        success: false,
        error: { code: 'INVALID_DATA', message: 'จำนวนเงินฝากต้องมากกว่า 0' },
      };
    }

    const goal = this.getById(id);
    if (!goal) {
      return {
        success: false,
        error: { code: 'NOT_FOUND', message: 'ไม่พบเป้าหมายการออม' },
      };
    }

    return this.update(id, {
      currentAmount: goal.currentAmount + amount,
    });
  }

  public static withdraw(id: string, amount: number): StorageResult<SavingsGoal> {
    if (amount <= 0) {
      return {
        success: false,
        error: { code: 'INVALID_DATA', message: 'จำนวนเงินถอนต้องมากกว่า 0' },
      };
    }

    const goal = this.getById(id);
    if (!goal) {
      return {
        success: false,
        error: { code: 'NOT_FOUND', message: 'ไม่พบเป้าหมายการออม' },
      };
    }

    const newAmount = Math.max(0, goal.currentAmount - amount);
    return this.update(id, {
      currentAmount: newAmount,
    });
  }

  public static saveAll(goals: SavingsGoal[]): StorageResult<boolean> {
    return StorageService.setItem(STORAGE_KEYS.SAVINGS_GOALS, goals);
  }
}
