import {
  SalaryPlanSettings,
  SalaryPlanSettingsSchema,
  SalaryPlanSettingsInput,
} from '../../types/salaryPlan';
import { StorageResult } from '../../types/storage';
import { StorageService } from './StorageService';
import { STORAGE_KEYS } from '../../constants/storageKeys';
import { round2 } from '../../utils/dateUtils';

export class SalaryPlanRepository {
  /**
   * Returns a fresh default settings object without freezing `updatedAt` at module load time.
   */
  public static getDefaultSettings(): SalaryPlanSettings {
    return {
      baseSalary: 30000,
      preset: '50_30_20',
      needsPercentage: 50,
      debtPercentage: 0,
      wantsPercentage: 30,
      savingsPercentage: 20,
    };
  }

  public static get DEFAULT_SETTINGS(): SalaryPlanSettings {
    return this.getDefaultSettings();
  }

  public static getSettings(): SalaryPlanSettings {
    const data = StorageService.getItem<Record<string, unknown>>(STORAGE_KEYS.SALARY_SETTINGS);
    if (!data || typeof data !== 'object') {
      return this.getDefaultSettings();
    }

    // Backward compat for v1 data missing debtPercentage
    const normalizedInput = {
      ...data,
      debtPercentage: typeof data.debtPercentage === 'number' ? data.debtPercentage : 0,
    };

    const validation = SalaryPlanSettingsSchema.safeParse(normalizedInput);
    return validation.success ? validation.data : this.getDefaultSettings();
  }

  public static saveSettings(
    settings: SalaryPlanSettingsInput
  ): StorageResult<SalaryPlanSettings> {
    const normalizedInput: SalaryPlanSettingsInput = {
      ...settings,
      baseSalary:
        typeof settings.baseSalary === 'number' ? round2(settings.baseSalary) : settings.baseSalary,
      debtPercentage: settings.debtPercentage ?? 0,
    };

    const validation = SalaryPlanSettingsSchema.safeParse(normalizedInput);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลการตั้งค่าเงินเดือนไม่ถูกต้อง (ผลรวมสัดส่วนต้องเท่ากับ 100%)',
          details: validation.error.issues,
        },
      };
    }

    const saved: SalaryPlanSettings = {
      ...validation.data,
      baseSalary: round2(validation.data.baseSalary),
      updatedAt: new Date().toISOString(),
    };

    const saveRes = StorageService.setItem(STORAGE_KEYS.SALARY_SETTINGS, saved);
    if (!saveRes.success) {
      return saveRes;
    }

    return { success: true, data: saved };
  }

  public static resetToDefault(): StorageResult<SalaryPlanSettings> {
    return this.saveSettings(this.getDefaultSettings());
  }
}
