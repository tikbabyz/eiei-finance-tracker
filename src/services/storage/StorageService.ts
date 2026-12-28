import { z } from 'zod';
import { StorageResult, StorageKeyUsage, StorageUsageReport, ThemeMode } from '../../types/storage';
import { STORAGE_KEYS, APP_METADATA } from '../../constants/storageKeys';
import { DEFAULT_CATEGORIES, inferExpenseCategoryBucket } from '../../constants/defaultCategories';
import { CategorySchema } from '../../types/category';
import { SalaryPlanSettingsSchema } from '../../types/salaryPlan';
import { round2 } from '../../utils/dateUtils';

const STORAGE_KEY_LABELS: Record<string, string> = {
  [STORAGE_KEYS.TRANSACTIONS]: 'รายการธุรกรรม',
  [STORAGE_KEYS.CATEGORIES]: 'หมวดหมู่',
  [STORAGE_KEYS.BOOKS]: 'สมุดบัญชี',
  [STORAGE_KEYS.BUDGETS]: 'งบประมาณรายเดือน',
  [STORAGE_KEYS.SAVINGS_GOALS]: 'เป้าหมายการออม',
  [STORAGE_KEYS.DEBTS]: 'หนี้สินและผ่อนชำระ',
  [STORAGE_KEYS.PLANNER_TASKS]: 'แผนชีวิตประจำวัน',
  [STORAGE_KEYS.PLANNER_JOURNAL]: 'สมุดบันทึกและสติกเกอร์แพลนเนอร์',
  [STORAGE_KEYS.SALARY_SETTINGS]: 'แผนจัดสรรเงินเดือน',
  [STORAGE_KEYS.RECURRING]: 'รายการประจำ',
  [STORAGE_KEYS.SENSORY_SETTINGS]: 'การตั้งค่าเสียงและสัมผัส',
  [STORAGE_KEYS.PRIVACY_MODE]: 'โหมดซ่อนยอดเงิน',
  [STORAGE_KEYS.THEME]: 'ธีมการแสดงผล',
  [STORAGE_KEYS.SCHEMA_VERSION]: 'เวอร์ชันโครงสร้างข้อมูล',
};

const ESTIMATED_QUOTA_BYTES = 5 * 1024 * 1024; // 5 MB typical localStorage quota

export interface MigrationResult {
  migrated: boolean;
  fromVersion: string | null;
  toVersion: string;
}

export class StorageService {
  private static isQuotaExceeded(error: unknown): boolean {
    if (!error || typeof error !== 'object') {
      return false;
    }

    const err = error as { name?: unknown; code?: unknown };
    return (
      err.name === 'QuotaExceededError' ||
      err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err.code === 22 ||
      err.code === 1014
    );
  }

  public static isAvailable(): boolean {
    if (typeof window === 'undefined' || !window.localStorage) {
      return false;
    }
    try {
      const testKey = '__storage_test__';
      window.localStorage.setItem(testKey, testKey);
      window.localStorage.removeItem(testKey);
      return true;
    } catch {
      return false;
    }
  }

  public static getRawItem(key: string): string | null {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    try {
      return window.localStorage.getItem(key);
    } catch (error) {
      console.error(`[StorageService] Failed to read raw key "${key}":`, error);
      return null;
    }
  }

  public static setRawItem(key: string, value: string): StorageResult<boolean> {
    if (typeof window === 'undefined' || !window.localStorage) {
      return {
        success: false,
        error: {
          code: 'STORAGE_UNAVAILABLE',
          message: 'พื้นที่จัดเก็บข้อมูลเบราว์เซอร์ไม่พร้อมใช้งานบนเซิร์ฟเวอร์',
        },
      };
    }

    try {
      window.localStorage.setItem(key, value);
      return { success: true, data: true };
    } catch (error) {
      if (this.isQuotaExceeded(error)) {
        return {
          success: false,
          error: {
            code: 'QUOTA_EXCEEDED',
            message: 'พื้นที่จัดเก็บข้อมูลบนเบราว์เซอร์เต็ม (Storage Quota Exceeded) กรุณาสำรองข้อมูลและลบรายการเก่าออก',
            details: error,
          },
        };
      }

      return {
        success: false,
        error: {
          code: 'UNKNOWN_ERROR',
          message: 'เกิดข้อผิดพลาดในการบันทึกข้อมูลลงเบราว์เซอร์',
          details: error,
        },
      };
    }
  }

  public static getItem<T>(key: string, schema?: z.ZodType<T>): T | null {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }

    try {
      const item = window.localStorage.getItem(key);
      if (item === null) {
        return null;
      }

      const parsed: unknown = JSON.parse(item);
      if (schema) {
        const validation = schema.safeParse(parsed);
        if (!validation.success) {
          console.warn(`[StorageService] Schema validation failed for key "${key}":`, validation.error);
          return null;
        }
        return validation.data;
      }

      return parsed as T;
    } catch (error) {
      console.error(`[StorageService] Failed to read key "${key}":`, error);
      return null;
    }
  }

  /**
   * Per-item resilient collection loader: validates each entry with itemSchema,
   * keeping all valid entries while logging and skipping corrupted records.
   */
  public static getCollectionSafe<T>(key: string, itemSchema: z.ZodType<T>): T[] {
    if (typeof window === 'undefined' || !window.localStorage) {
      return [];
    }

    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) {
        return [];
      }

      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        console.warn(`[StorageService] Expected array for key "${key}", got ${typeof parsed}`);
        return [];
      }

      const validItems: T[] = [];
      let skippedCount = 0;

      for (let i = 0; i < parsed.length; i++) {
        const validation = itemSchema.safeParse(parsed[i]);
        if (validation.success) {
          validItems.push(validation.data);
        } else {
          skippedCount++;
          console.warn(
            `[StorageService] Skipped corrupted item #${i} in "${key}":`,
            validation.error.issues
          );
        }
      }

      if (skippedCount > 0) {
        console.warn(
          `[StorageService] Recovered ${validItems.length} valid item(s) from "${key}" (skipped ${skippedCount}).`
        );
      }

      return validItems;
    } catch (error) {
      console.error(`[StorageService] Failed to parse collection for key "${key}":`, error);
      return [];
    }
  }

  public static setItem<T>(key: string, value: T): StorageResult<boolean> {
    if (typeof window === 'undefined' || !window.localStorage) {
      return {
        success: false,
        error: {
          code: 'STORAGE_UNAVAILABLE',
          message: 'พื้นที่จัดเก็บข้อมูลเบราว์เซอร์ไม่พร้อมใช้งานบนเซิร์ฟเวอร์',
        },
      };
    }

    try {
      const serialized = JSON.stringify(value);
      window.localStorage.setItem(key, serialized);
      return { success: true, data: true };
    } catch (error) {
      if (this.isQuotaExceeded(error)) {
        return {
          success: false,
          error: {
            code: 'QUOTA_EXCEEDED',
            message: 'พื้นที่จัดเก็บข้อมูลบนเบราว์เซอร์เต็ม (Storage Quota Exceeded) กรุณาสำรองข้อมูลและลบรายการเก่าออก',
            details: error,
          },
        };
      }

      return {
        success: false,
        error: {
          code: 'UNKNOWN_ERROR',
          message: 'เกิดข้อผิดพลาดในการบันทึกข้อมูลลงเบราว์เซอร์',
          details: error,
        },
      };
    }
  }

  public static removeItem(key: string): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  }

  public static clear(): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
  }

  /**
   * Measure total UTF-16 byte usage across ALL known STORAGE_KEYS (length * 2).
   */
  public static getTotalUsageBytes(): number {
    if (typeof window === 'undefined' || !window.localStorage) {
      return 0;
    }

    let totalBytes = 0;
    for (const key of Object.values(STORAGE_KEYS)) {
      const raw = this.getRawItem(key);
      if (raw !== null) {
        totalBytes += raw.length * 2;
      }
    }
    return totalBytes;
  }

  /**
   * Return per-key storage usage breakdown across ALL known STORAGE_KEYS.
   */
  public static getKeyUsageBreakdown(): StorageKeyUsage[] {
    const breakdown: StorageKeyUsage[] = [];

    for (const key of Object.values(STORAGE_KEYS)) {
      const raw = this.getRawItem(key);
      const bytes = raw !== null ? raw.length * 2 : 0;
      let itemCount = 0;

      if (raw !== null) {
        try {
          const parsed: unknown = JSON.parse(raw);
          itemCount = Array.isArray(parsed) ? parsed.length : 1;
        } catch {
          // Plain string keys such as theme or schema version
          itemCount = raw.length > 0 ? 1 : 0;
        }
      }

      breakdown.push({
        key,
        label: STORAGE_KEY_LABELS[key] || key,
        bytes,
        kilobytes: round2(bytes / 1024),
        itemCount,
      });
    }

    return breakdown;
  }

  public static getUsageReport(): StorageUsageReport {
    const breakdown = this.getKeyUsageBreakdown();
    const totalBytes = breakdown.reduce((sum, item) => sum + item.bytes, 0);
    return {
      totalBytes,
      totalKilobytes: round2(totalBytes / 1024),
      estimatedQuotaBytes: ESTIMATED_QUOTA_BYTES,
      usagePercent: round2((totalBytes / ESTIMATED_QUOTA_BYTES) * 100),
      breakdown,
    };
  }

  public static getTheme(): ThemeMode {
    const raw = this.getRawItem(STORAGE_KEYS.THEME);
    if (!raw) return 'light';
    const normalized = raw.replace(/^"|"$/g, '').trim();
    return normalized === 'dark' ? 'dark' : 'light';
  }

  public static setTheme(theme: ThemeMode): StorageResult<ThemeMode> {
    const safeTheme: ThemeMode = theme === 'dark' ? 'dark' : 'light';
    const res = this.setRawItem(STORAGE_KEYS.THEME, safeTheme);
    if (!res.success) {
      return res;
    }
    return { success: true, data: safeTheme };
  }

  public static getSchemaVersion(): string | null {
    const raw = this.getRawItem(STORAGE_KEYS.SCHEMA_VERSION);
    if (!raw) return null;
    return raw.replace(/^"|"$/g, '').trim() || null;
  }

  /**
   * Idempotent v1 -> v2 schema migration:
   * - Backfills `bucket` on existing expense categories & ensures `cat-exp-debt` exists
   * - Backfills `debtPercentage: 0` on existing salaryPlan settings
   * - Stamps `STORAGE_KEYS.SCHEMA_VERSION` with `APP_METADATA.SCHEMA_VERSION` ('2.0.0')
   */
  public static migrateIfNeeded(): MigrationResult {
    const targetVersion = APP_METADATA.SCHEMA_VERSION;
    if (typeof window === 'undefined' || !window.localStorage) {
      return { migrated: false, fromVersion: null, toVersion: targetVersion };
    }

    const currentVersion = this.getSchemaVersion();
    if (currentVersion === targetVersion) {
      return { migrated: false, fromVersion: currentVersion, toVersion: targetVersion };
    }

    // 1. Migrate existing categories (backfill bucket + ensure cat-exp-debt system category)
    const rawCategories = this.getRawItem(STORAGE_KEYS.CATEGORIES);
    if (rawCategories !== null) {
      const existingCategories = this.getCollectionSafe(STORAGE_KEYS.CATEGORIES, CategorySchema);
      if (existingCategories.length > 0) {
        const migratedCategories = existingCategories.map((cat) => {
          if (cat.type === 'expense' && !cat.bucket) {
            return {
              ...cat,
              bucket: inferExpenseCategoryBucket(cat),
            };
          }
          return cat;
        });

        const hasDebtCategory = migratedCategories.some((cat) => cat.id === 'cat-exp-debt');
        if (!hasDebtCategory) {
          const defaultDebtCat = DEFAULT_CATEGORIES.find((cat) => cat.id === 'cat-exp-debt');
          if (defaultDebtCat) {
            const miscIdx = migratedCategories.findIndex((cat) => cat.id === 'cat-exp-misc');
            if (miscIdx >= 0) {
              migratedCategories.splice(miscIdx, 0, { ...defaultDebtCat });
            } else {
              migratedCategories.push({ ...defaultDebtCat });
            }
          }
        }

        this.setItem(STORAGE_KEYS.CATEGORIES, migratedCategories);
      }
    }

    // 2. Migrate existing salaryPlan (backfill debtPercentage: 0)
    const rawSalary = this.getRawItem(STORAGE_KEYS.SALARY_SETTINGS);
    if (rawSalary !== null) {
      try {
        const parsedSalary: unknown = JSON.parse(rawSalary);
        if (parsedSalary && typeof parsedSalary === 'object' && !Array.isArray(parsedSalary)) {
          const salaryRecord = parsedSalary as Record<string, unknown>;
          const candidate = {
            ...salaryRecord,
            debtPercentage:
              typeof salaryRecord.debtPercentage === 'number' ? salaryRecord.debtPercentage : 0,
          };
          const validated = SalaryPlanSettingsSchema.safeParse(candidate);
          if (validated.success) {
            this.setItem(STORAGE_KEYS.SALARY_SETTINGS, validated.data);
          }
        }
      } catch (error) {
        console.warn('[StorageService] Failed to migrate salary settings:', error);
      }
    }

    // 3. Record schema version
    this.setRawItem(STORAGE_KEYS.SCHEMA_VERSION, targetVersion);

    return {
      migrated: true,
      fromVersion: currentVersion,
      toVersion: targetVersion,
    };
  }
}
