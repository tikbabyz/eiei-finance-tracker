import { Transaction } from '../../types/transaction';
import { Category } from '../../types/category';
import { MonthlyBudget } from '../../types/budget';
import { SavingsGoal } from '../../types/savingsGoal';
import { DebtItem } from '../../types/debt';
import { PlannerJournalState, PlannerTask } from '../../types/planner';
import { RecurringTransaction } from '../../types/recurringTransaction';
import { SalaryPlanSettings } from '../../types/salaryPlan';
import { SensorySettings } from '../../types/sensory';
import { AccountBook } from '../../types/book';
import {
  BackupData,
  BackupDataInput,
  BackupDataSchema,
  BackupDataV2,
  RestoreSummary,
} from '../../types/backup';
import { ColorTheme, Locale, StorageResult, ThemeMode } from '../../types/storage';
import { isValidColorTheme, isValidLocale } from '../../i18n/translations';
import { StorageService } from '../storage/StorageService';
import { TransactionRepository } from '../storage/TransactionRepository';
import { CategoryRepository } from '../storage/CategoryRepository';
import { BookRepository } from '../storage/BookRepository';
import { BudgetRepository } from '../storage/BudgetRepository';
import { SavingsGoalRepository } from '../storage/SavingsGoalRepository';
import { DebtRepository } from '../storage/DebtRepository';
import { PlannerTaskRepository } from '../storage/PlannerTaskRepository';
import { PlannerJournalRepository } from '../storage/PlannerJournalRepository';
import { RecurringRepository } from '../storage/RecurringRepository';
import { SalaryPlanRepository } from '../storage/SalaryPlanRepository';
import { SoundSynthesizer } from '../sound/SoundSynthesizer';
import { APP_METADATA, STORAGE_KEYS } from '../../constants/storageKeys';
import { getTodayDateString } from '../../utils/dateUtils';

export interface ExportBackupOptions {
  books?: AccountBook[];
  debts?: DebtItem[];
  plannerTasks?: PlannerTask[];
  plannerJournal?: PlannerJournalState;
  recurringTransactions?: RecurringTransaction[];
  salaryPlan?: SalaryPlanSettings;
  sensorySettings?: SensorySettings;
  theme?: ThemeMode;
  colorTheme?: ColorTheme;
  locale?: Locale;
}

function readStoredColorTheme(): ColorTheme {
  const raw = StorageService.getRawItem(STORAGE_KEYS.COLOR_THEME);
  const normalized = raw ? raw.replace(/^"|"$/g, '').trim() : '';
  return isValidColorTheme(normalized) ? normalized : 'rose';
}

function readStoredLocale(): Locale {
  const raw = StorageService.getRawItem(STORAGE_KEYS.LOCALE);
  const normalized = raw ? raw.replace(/^"|"$/g, '').trim() : '';
  return isValidLocale(normalized) ? normalized : 'th';
}

export class BackupRestoreService {
  /**
   * สร้างอ็อบเจกต์สำรองข้อมูล v2 ครบทุก Entity พร้อม Metadata และ Timestamp
   */
  public static exportBackup(
    transactions: Transaction[] = TransactionRepository.getAll(),
    categories: Category[] = CategoryRepository.getAll(),
    budgets: MonthlyBudget[] = BudgetRepository.getAll(),
    savingsGoals: SavingsGoal[] = SavingsGoalRepository.getAll(),
    options?: ExportBackupOptions
  ): BackupDataV2 {
    const exportedAt = new Date().toISOString();

    return {
      version: APP_METADATA.BACKUP_VERSION,
      appName: APP_METADATA.APP_NAME,
      exportedAt,
      metadata: {
        appName: APP_METADATA.APP_NAME,
        version: APP_METADATA.BACKUP_VERSION,
        schemaVersion: APP_METADATA.SCHEMA_VERSION,
        exportedAt,
      },
      categories,
      books: options?.books ?? BookRepository.getAll(),
      transactions,
      budgets,
      savingsGoals,
      debts: options?.debts ?? DebtRepository.getAll(),
      plannerTasks: options?.plannerTasks ?? PlannerTaskRepository.getAll(),
      plannerJournal: options?.plannerJournal ?? PlannerJournalRepository.getState(),
      recurringTransactions: options?.recurringTransactions ?? RecurringRepository.getAll(),
      salaryPlan: options?.salaryPlan ?? SalaryPlanRepository.getSettings(),
      sensorySettings: options?.sensorySettings ?? SoundSynthesizer.getSettings(),
      theme: options?.theme ?? StorageService.getTheme(),
      colorTheme: options?.colorTheme ?? readStoredColorTheme(),
      locale: options?.locale ?? readStoredLocale(),
    };
  }

  /**
   * ดาวน์โหลดไฟล์สำรองข้อมูล JSON ลงเครื่องผู้ใช้ (ใช้ Local Date ป้องกัน UTC shift)
   */
  public static downloadBackupJson(backup: BackupData, filename?: string): void {
    if (typeof window === 'undefined') return;

    const dateStr = getTodayDateString();
    const finalFilename = filename || `TT_Finance_Backup_${dateStr}.json`;

    const jsonString = JSON.stringify(backup, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = finalFilename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }

  /**
   * ตรวจสอบความถูกต้องของข้อความ JSON และสกีมาด้วย Zod (รองรับทั้ง v1 และ v2)
   */
  public static validateAndParseBackup(
    jsonString: string
  ): { success: true; data: BackupData } | { success: false; error: string } {
    try {
      const parsed: unknown = JSON.parse(jsonString);
      const validation = BackupDataSchema.safeParse(parsed);

      if (!validation.success) {
        const issues = validation.error.issues || [];
        const errorDetails = issues.map((e) => `${e.path.join('.')}: ${e.message}`).join(', ');
        return {
          success: false,
          error: `รูปแบบข้อมูลสำรองไม่ถูกต้อง (${errorDetails})`,
        };
      }

      return {
        success: true,
        data: validation.data,
      };
    } catch {
      return {
        success: false,
        error: 'ไฟล์ที่เลือกไม่ใช่รูปแบบ JSON ที่ถูกต้อง',
      };
    }
  }

  /**
   * กู้คืนข้อมูลลงในพื้นที่จัดเก็บแบบ Atomic พร้อม Snapshot & Rollback ทุกคีย์หากเขียนล้มเหลว
   * - รองรับทั้งไฟล์สำรอง v1 และ v2
   * - เขียนทับทุกคอลเลกชันเสมอแม้จะเป็นอาร์เรย์ว่าง [] เพื่อป้องกันข้อมูลค้างเก่า (Stale Data)
   * - คืนค่าสรุปจำนวนรายการที่กู้คืนทั้งหมด (RestoreSummary)
   */
  public static restoreBackup(
    backupData: BackupData | BackupDataInput
  ): StorageResult<RestoreSummary> {
    const validation = BackupDataSchema.safeParse(backupData);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลสำรองไม่ผ่านการตรวจสอบโครงสร้าง',
          details: validation.error.issues,
        },
      };
    }

    const data = validation.data;

    // 1. Snapshot ALL storage keys before writing anything
    const allKeys = Object.values(STORAGE_KEYS);
    const snapshot = new Map<string, string | null>();
    for (const key of allKeys) {
      snapshot.set(key, StorageService.getRawItem(key));
    }

    const rollback = (): void => {
      for (const [key, previousValue] of snapshot.entries()) {
        if (previousValue === null) {
          StorageService.removeItem(key);
        } else {
          StorageService.setRawItem(key, previousValue);
        }
      }
    };

    // 2. Write every collection unconditionally (including empty [])
    const categoryResult = CategoryRepository.bulkSet(data.categories);
    if (!categoryResult.success) {
      rollback();
      return categoryResult;
    }

    const bookResult =
      data.books !== undefined
        ? BookRepository.bulkSet(data.books)
        : BookRepository.resetToDefaults();
    if (!bookResult.success) {
      rollback();
      return bookResult;
    }

    const transactionResult = TransactionRepository.bulkSet(data.transactions);
    if (!transactionResult.success) {
      rollback();
      return transactionResult;
    }

    const budgetResult = BudgetRepository.saveAll(data.budgets);
    if (!budgetResult.success) {
      rollback();
      return budgetResult;
    }

    const goalResult = SavingsGoalRepository.saveAll(data.savingsGoals);
    if (!goalResult.success) {
      rollback();
      return goalResult;
    }

    const debtResult = DebtRepository.bulkSet(data.debts);
    if (!debtResult.success) {
      rollback();
      return debtResult;
    }

    const plannerResult = PlannerTaskRepository.bulkSet(data.plannerTasks);
    if (!plannerResult.success) {
      rollback();
      return plannerResult;
    }

    const recurringResult = RecurringRepository.bulkSet(data.recurringTransactions);
    if (!recurringResult.success) {
      rollback();
      return recurringResult;
    }

    // 3. Optional settings & preferences (present in v2, omitted in v1)
    if (data.plannerJournal !== undefined) {
      const journalResult = PlannerJournalRepository.saveState(data.plannerJournal);
      if (!journalResult.success) {
        rollback();
        return journalResult;
      }
    }

    if (data.salaryPlan !== undefined) {
      const salaryResult = SalaryPlanRepository.saveSettings(data.salaryPlan);
      if (!salaryResult.success) {
        rollback();
        return salaryResult;
      }
    }

    if (data.sensorySettings !== undefined) {
      const sensoryResult = StorageService.setItem(
        STORAGE_KEYS.SENSORY_SETTINGS,
        data.sensorySettings
      );
      if (!sensoryResult.success) {
        rollback();
        return sensoryResult;
      }
    }

    if (data.theme !== undefined) {
      const themeResult = StorageService.setTheme(data.theme);
      if (!themeResult.success) {
        rollback();
        return themeResult;
      }
    }

    if (data.colorTheme !== undefined) {
      const colorThemeResult = StorageService.setRawItem(
        STORAGE_KEYS.COLOR_THEME,
        data.colorTheme
      );
      if (!colorThemeResult.success) {
        rollback();
        return colorThemeResult;
      }
    }

    if (data.locale !== undefined) {
      const localeResult = StorageService.setRawItem(STORAGE_KEYS.LOCALE, data.locale);
      if (!localeResult.success) {
        rollback();
        return localeResult;
      }
    }

    // 4. Stamp schema version
    const versionResult = StorageService.setRawItem(
      STORAGE_KEYS.SCHEMA_VERSION,
      APP_METADATA.SCHEMA_VERSION
    );
    if (!versionResult.success) {
      rollback();
      return versionResult;
    }

    return {
      success: true,
      data: {
        categories: data.categories.length,
        books: bookResult.data.length,
        transactions: data.transactions.length,
        budgets: data.budgets.length,
        savingsGoals: data.savingsGoals.length,
        debts: data.debts.length,
        plannerTasks: data.plannerTasks.length,
        hasPlannerJournal: data.plannerJournal !== undefined,
        recurringTransactions: data.recurringTransactions.length,
        hasSalaryPlan: data.salaryPlan !== undefined,
        hasSensorySettings: data.sensorySettings !== undefined,
        hasTheme: data.theme !== undefined,
        hasColorTheme: data.colorTheme !== undefined,
        hasLocale: data.locale !== undefined,
      },
    };
  }
}
