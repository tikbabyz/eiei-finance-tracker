import { SalaryPlanSettings, SalaryPlanSettingsSchema, SalaryPlanSettingsInput } from '../../types/salaryPlan';
import { StorageResult } from '../../types/storage';
import { StorageService } from './StorageService';
import { STORAGE_KEYS } from '../../constants/storageKeys';

export class SalaryPlanRepository {
  public static readonly DEFAULT_SETTINGS: SalaryPlanSettings = {
    baseSalary: 30000,
    preset: '50_30_20',
    needsPercentage: 50,
    wantsPercentage: 30,
    savingsPercentage: 20,
    updatedAt: new Date().toISOString(),
  };

  public static getSettings(): SalaryPlanSettings {
    const data = StorageService.getItem<SalaryPlanSettings>(STORAGE_KEYS.SALARY_SETTINGS);
    if (!data) {
      return this.DEFAULT_SETTINGS;
    }
    const validation = SalaryPlanSettingsSchema.safeParse(data);
    return validation.success ? validation.data : this.DEFAULT_SETTINGS;
  }

  public static saveSettings(settings: SalaryPlanSettingsInput): StorageResult<SalaryPlanSettings> {
    const validation = SalaryPlanSettingsSchema.safeParse(settings);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลการตั้งค่าเงินเดือนไม่ถูกต้อง',
          details: validation.error.issues,
        },
      };
    }

    const saved: SalaryPlanSettings = {
      ...validation.data,
      updatedAt: new Date().toISOString(),
    };

    const saveRes = StorageService.setItem(STORAGE_KEYS.SALARY_SETTINGS, saved);
    if (!saveRes.success) {
      return saveRes;
    }

    return { success: true, data: saved };
  }
}
