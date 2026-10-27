# ซิกเนเจอร์ของเมธอดและอินเทอร์เฟซ (Component Methods & Signatures)
# ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker)

---

## 1. นิยามโครงสร้างข้อมูลหลัก (Core Data Types)

```typescript
// ประเภทธุรกรรม
export type TransactionType = 'INCOME' | 'EXPENSE';

// โครงสร้างหมวดหมู่
export interface Category {
  id: string;
  name: string;
  type: TransactionType;
  color: string;
  icon: string;
  isDefault: boolean;
  createdAt: string;
}

// โครงสร้างธุรกรรมรายรับ-รายจ่าย
export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  categoryId: string;
  date: string; // ISO Date String (YYYY-MM-DDTHH:mm:ss.sssZ)
  note?: string;
  createdAt: string;
  updatedAt: string;
}

// โครงสร้างสรุปภาพรวมทางการเงิน
export interface FinancialSummary {
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  transactionCount: number;
}

// โครงสร้างสัดส่วนรายจ่ายแยกตามหมวดหมู่
export interface CategoryBreakdown {
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  totalAmount: number;
  percentage: number;
  transactionCount: number;
}

// ตัวกรองช่วงเวลา
export interface DateFilter {
  period: 'ALL' | 'TODAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'THIS_YEAR' | 'CUSTOM';
  startDate?: string;
  endDate?: string;
}

// โครงสร้างไฟล์สำรองข้อมูล (JSON Backup Schema)
export interface BackupData {
  version: number;
  exportedAt: string;
  categories: Category[];
  transactions: Transaction[];
}
```

---

## 2. Storage Service & Repositories

### 2.1 IStorageService
จัดการการเข้าถึง LocalStorage และตรวจจับความผิดพลาด

```typescript
export interface IStorageService {
  /** อ่านข้อมูลจาก Storage ตาม key และถอดรหัส JSON */
  getItem<T>(key: string): T | null;

  /** เขียนข้อมูลลง Storage พร้อมตรวจสอบ Quota Error */
  setItem<T>(key: string, value: T): void;

  /** ลบ key ที่ระบุ */
  removeItem(key: string): void;

  /** ล้างข้อมูลทั้งหมดของระบบ */
  clearAll(): void;

  /** ตรวจสอบขนาดพื้นที่จัดเก็บที่ใช้ไป (bytes) */
  getStorageUsageBytes(): number;
}
```

### 2.2 ITransactionRepository
จัดการข้อมูลธุรกรรมในระดับ Storage

```typescript
export interface ITransactionRepository {
  /** ดึงรายการธุรกรรมทั้งหมด เรียงตามวันที่ล่าสุด */
  getAll(): Transaction[];

  /** ดึงรายการตาม ID */
  getById(id: string): Transaction | null;

  /** ดึงรายการตามช่วงวันที่ และ/หรือหมวดหมู่ */
  query(filter: DateFilter, categoryId?: string, searchKeyword?: string): Transaction[];

  /** บันทึกรายการใหม่ */
  create(transaction: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>): Transaction;

  /** แก้ไขรายการ */
  update(id: string, updates: Partial<Omit<Transaction, 'id' | 'createdAt'>>): Transaction;

  /** ลบรายการตาม ID */
  delete(id: string): boolean;

  /** ล้างรายการทั้งหมด */
  clear(): void;

  /** แทนที่ข้อมูลทั้งหมดด้วยชุดข้อมูลนำเข้า (สำหรับ Restore) */
  importAll(transactions: Transaction[]): void;
}
```

### 2.3 ICategoryRepository
จัดการหมวดหมู่รายรับ-รายจ่าย

```typescript
export interface ICategoryRepository {
  /** ดึงหมวดหมู่ทั้งหมด */
  getAll(): Category[];

  /** ดึงหมวดหมู่ตาม ID */
  getById(id: string): Category | null;

  /** บันทึกหมวดหมู่ใหม่ */
  create(category: Omit<Category, 'id' | 'createdAt' | 'isDefault'>): Category;

  /** แก้ไขหมวดหมู่ */
  update(id: string, updates: Partial<Omit<Category, 'id' | 'createdAt' | 'isDefault'>>): Category;

  /** ลบหมวดหมู่ (จะปฏิเสธหากมี transaction อ้างอิงอยู่) */
  delete(id: string): boolean;

  /** ตรวจสอบว่าหมวดหมู่นี้มีรายการธุรกรรมผูกอยู่หรือไม่ */
  hasTransactions(categoryId: string): boolean;

  /** กู้คืนหมวดหมู่เริ่มต้น (Reset Defaults) */
  resetToDefaults(): Category[];

  /** แทนที่หมวดหมู่ทั้งหมดด้วยชุดข้อมูลนำเข้า */
  importAll(categories: Category[]): void;
}
```

---

## 3. Business Services Layer

### 3.1 AnalyticsEngine (Pure Functions)
ตรรกะการคำนวณและรวบรวมสถิติ

```typescript
export class AnalyticsEngine {
  /** คำนวณยอดเงินคงเหลือ รายรับรวม และรายจ่ายรวม */
  static calculateSummary(transactions: Transaction[]): FinancialSummary;

  /** คำนวณสัดส่วนค่าใช้จ่ายแยกตามหมวดหมู่สำหรับกราฟโดนัท */
  static calculateCategoryBreakdown(
    transactions: Transaction[],
    categories: Category[],
    type: TransactionType = 'EXPENSE'
  ): CategoryBreakdown[];

  /** กรองรายการธุรกรรมตามเงื่อนไขวันที่ */
  static filterByDate(transactions: Transaction[], filter: DateFilter): Transaction[];
}
```

### 3.2 ExcelExportService
บริการสร้างไฟล์ Excel 2 ชีท

```typescript
export interface ExcelExportOptions {
  fileName?: string;
  filter?: DateFilter;
  includeSummarySheet?: boolean;
}

export class ExcelExportService {
  /** สร้างและดาวน์โหลดไฟล์ Excel 2 ชีท (.xlsx) ผ่านเบราว์เซอร์ */
  static async exportToExcel(
    transactions: Transaction[],
    categories: Category[],
    options?: ExcelExportOptions
  ): Promise<void>;

  /** Escape ข้อความเพื่อป้องกัน Formula Injection */
  static sanitizeForExcel(value: string | undefined): string;

  /** แปลงวันที่เป็นข้อความภาษาไทยสำหรับหัวรายงาน */
  static formatThaiDate(dateStr: string): string;
}
```

### 3.3 BackupRestoreService
บริการสำรองและกู้คืนข้อมูล

```typescript
export class BackupRestoreService {
  /** ส่งออกข้อมูลเป็นไฟล์ JSON และสั่งดาวน์โหลด */
  static exportBackup(categories: Category[], transactions: Transaction[]): void;

  /** ตรวจสอบความถูกต้องของไฟล์ JSON ก่อนกู้คืน (Zod Validation) */
  static validateBackupFile(fileContent: string): {
    isValid: boolean;
    data?: BackupData;
    error?: string;
  };
}
```

---

## 4. Custom Hooks Signatures

```typescript
// useTransactions
export function useTransactions(): {
  transactions: Transaction[];
  filteredTransactions: Transaction[];
  filter: DateFilter;
  searchKeyword: string;
  setFilter: (filter: DateFilter) => void;
  setSearchKeyword: (keyword: string) => void;
  addTransaction: (data: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>) => Transaction;
  updateTransaction: (id: string, data: Partial<Transaction>) => Transaction;
  deleteTransaction: (id: string) => boolean;
};

// useCategories
export function useCategories(): {
  categories: Category[];
  incomeCategories: Category[];
  expenseCategories: Category[];
  addCategory: (data: Omit<Category, 'id' | 'createdAt' | 'isDefault'>) => Category;
  updateCategory: (id: string, data: Partial<Category>) => Category;
  deleteCategory: (id: string) => { success: boolean; message?: string };
  getCategoryById: (id: string) => Category | undefined;
};

// useAnalytics
export function useAnalytics(): {
  summary: FinancialSummary;
  expenseBreakdown: CategoryBreakdown[];
  incomeBreakdown: CategoryBreakdown[];
};

// useExcelExport
export function useExcelExport(): {
  isExporting: boolean;
  exportError: string | null;
  exportAll: () => Promise<void>;
  exportFiltered: () => Promise<void>;
};
```
