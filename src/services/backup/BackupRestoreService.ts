import { Transaction } from '../../types/transaction';
import { Category } from '../../types/category';
import { MonthlyBudget } from '../../types/budget';
import { SavingsGoal } from '../../types/savingsGoal';
import { BackupData, BackupDataSchema } from '../../types/backup';
import { StorageResult } from '../../types/storage';
import { TransactionRepository } from '../storage/TransactionRepository';
import { CategoryRepository } from '../storage/CategoryRepository';
import { BudgetRepository } from '../storage/BudgetRepository';
import { SavingsGoalRepository } from '../storage/SavingsGoalRepository';
import { APP_METADATA } from '../../constants/storageKeys';

export class BackupRestoreService {
  /**
   * สร้างอ็อบเจกต์สำรองข้อมูลพร้อมระบุเวอร์ชันและ Timestamp
   */
  public static exportBackup(
    transactions: Transaction[],
    categories: Category[],
    budgets: MonthlyBudget[] = BudgetRepository.getAll(),
    savingsGoals: SavingsGoal[] = SavingsGoalRepository.getAll()
  ): BackupData {
    return {
      version: APP_METADATA.CURRENT_VERSION,
      appName: APP_METADATA.APP_NAME,
      exportedAt: new Date().toISOString(),
      transactions,
      categories,
      budgets,
      savingsGoals,
    };
  }

  /**
   * ดาวน์โหลดไฟล์สำรองข้อมูล JSON ลงเครื่องผู้ใช้
   */
  public static downloadBackupJson(backup: BackupData, filename?: string): void {
    if (typeof window === 'undefined') return;

    const dateStr = new Date().toISOString().split('T')[0];
    const finalFilename = filename || `CPK_Finance_Backup_${dateStr}.json`;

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
   * ตรวจสอบความถูกต้องของข้อความ JSON และสกีมาด้วย Zod (Atomic Validation)
   */
  public static validateAndParseBackup(jsonString: string): { success: true; data: BackupData } | { success: false; error: string } {
    try {
      const parsed = JSON.parse(jsonString);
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
   * กู้คืนข้อมูลลงในพื้นที่จัดเก็บแบบ Atomic
   */
  public static restoreBackup(backupData: BackupData): StorageResult<boolean> {
    // 1. บันทึกหมวดหมู่
    const categoryResult = CategoryRepository.bulkSet(backupData.categories);
    if (!categoryResult.success) {
      return categoryResult;
    }

    // 2. บันทึกรายการธุรกรรม
    const transactionResult = TransactionRepository.bulkSet(backupData.transactions);
    if (!transactionResult.success) {
      return transactionResult;
    }

    // 3. บันทึกงบประมาณ (ถ้ามี)
    if (backupData.budgets && backupData.budgets.length > 0) {
      BudgetRepository.saveAll(backupData.budgets);
    }

    // 4. บันทึกเป้าหมายการออม (ถ้ามี)
    if (backupData.savingsGoals && backupData.savingsGoals.length > 0) {
      SavingsGoalRepository.saveAll(backupData.savingsGoals);
    }

    return { success: true, data: true };
  }
}
