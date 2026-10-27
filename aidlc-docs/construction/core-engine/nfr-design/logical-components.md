# เอกสารส่วนประกอบเชิงตรรกะ (Logical Components Specification)
# Unit 1: `core-engine` - ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker)

เอกสารนี้ระบุรายละเอียดของส่วนประกอบเชิงตรรกะ (Logical Components), โครงสร้างคลาส/โมดูล, เมธอด, หน้าที่ความรับผิดชอบ และการปฏิสัมพันธ์ของแต่ละส่วนประกอบใน Unit 1 (`core-engine`)

---

## 1. ผังส่วนประกอบเชิงตรรกะ (Logical Component Architecture)

```
+-------------------------------------------------------------------------------------------------+
|                                       UNIT 1: CORE-ENGINE                                       |
|                                                                                                 |
|   +-----------------------------------------------------------------------------------------+   |
|   | Domain Types & Schemas (`src/types/`)                                                   |   |
|   | - TransactionSchema, CategorySchema, BackupDataSchema (Zod)                             |   |
|   +-----------------------------------------------------------------------------------------+   |
|                                                ^                                                |
|                                                | (Types & Validation)                           |
|   +--------------------------+   +-------------+------------+   +---------------------------+   |
|   |  Data Access Layer       |   | Pure Analytics Core      |   | Spreadsheet & Export      |   |
|   |  (`src/services/storage`)|   | (`src/services/analytics`|   | (`src/services/excel/`)   |   |
|   |                          |   |                          |   |                           |   |
|   |  +--------------------+  |   |  +--------------------+  |   |  +---------------------+  |   |
|   |  | StorageService     |  |   |  | AnalyticsEngine    |  |   |  | ExcelExportService  |  |   |
|   |  | (Safe LocalStorage)|  |   |  | - calculateSummary |  |   |  | - 2-Sheet Workbook  |  |   |
|   |  +--------------------+  |   |  | - calculateBreakdown| |   |  | - Styling & Numbers |  |   |
|   |            |             |   |  | - filterTrans      |  |   |  +---------------------+  |   |
|   |            v             |   |  +--------------------+  |   |            ^              |   |
|   |  +--------------------+  |   +--------------------------+   |            | (Uses)       |   |
|   |  | TransactionRepo    |  |                                  |  +---------------------+  |   |
|   |  | CategoryRepo       |  |                                  |  | excelSanitizer      |  |   |
|   |  +--------------------+  |   +--------------------------+   |  | (Formula Guard)     |  |   |
|   +--------------------------+   | Backup & Migration       |   |  +---------------------+  |   |
|                                  | (`src/services/backup/`) |   +---------------------------+   |
|                                  |                          |                                   |
|                                  |  +--------------------+  |                                   |
|                                  |  | BackupRestore      |  |                                   |
|                                  |  | Service            |  |                                   |
|                                  |  +--------------------+  |                                   |
|                                  +--------------------------+                                   |
+-------------------------------------------------------------------------------------------------+
```

---

## 2. รายละเอียดส่วนประกอบเชิงตรรกะ (Component Specifications)

### 2.1 `StorageService` (`src/services/storage/StorageService.ts`)
- **หน้าที่**: ทำหน้าที่เป็น Abstraction Layer ครอบ `window.localStorage` จัดการแปลง JSON และดักจับข้อผิดพลาด
- **เมธอดหลัก**:
  - `getItem<T>(key: string, schema: z.ZodType<T>): T | null`: อ่านและ Validate ข้อมูล หากผิดพลาดจะส่งกลับค่า null
  - `setItem<T>(key: string, value: T): StorageResult<boolean>`: บันทึกข้อมูลและดักจับ `QuotaExceededError`
  - `removeItem(key: string): void`: ลบข้อมูลตาม key
  - `isStorageAvailable(): boolean`: ตรวจสอบความพร้อมใช้งานของ LocalStorage

---

### 2.2 `TransactionRepository` (`src/services/storage/TransactionRepository.ts`)
- **หน้าที่**: จัดการวงจรชีวิตของรายการธุรกรรม (Transaction Data Access)
- **เมธอดหลัก**:
  - `getAll(): Transaction[]`: ดึงรายการธุรกรรมทั้งหมด (เรียงตามวันที่ล่าสุดก่อน)
  - `getById(id: string): Transaction | undefined`: ค้นหาตาม id
  - `create(data: CreateTransactionDTO): StorageResult<Transaction>`: บันทึกรายการใหม่
  - `update(id: string, data: UpdateTransactionDTO): StorageResult<Transaction>`: อัปเดตรายการเดิม
  - `delete(id: string): StorageResult<boolean>`: ลบรายการตาม id
  - `countByCategoryId(categoryId: string): number`: นับจำนวนรายการที่ผูกกับหมวดหมู่ที่ระบุ (ใช้สำหรับ Category Deletion Guard)

---

### 2.3 `CategoryRepository` (`src/services/storage/CategoryRepository.ts`)
- **หน้าที่**: จัดการข้อมูลหมวดหมู่ (Category Data Access) พร้อมรักษากฎความคงสภาพ
- **เมธอดหลัก**:
  - `getAll(): Category[]`: ดึงหมวดหมู่ทั้งหมด (หมวดหมู่เริ่มต้น + หมวดหมู่ที่ผู้ใช้สร้าง)
  - `getById(id: string): Category | undefined`: ค้นหาตาม id
  - `create(data: CreateCategoryDTO): StorageResult<Category>`: สร้างหมวดหมู่ใหม่ (ตรวจสอบชื่อซ้ำ)
  - `update(id: string, data: UpdateCategoryDTO): StorageResult<Category>`: อัปเดตสีหรือไอคอน
  - `delete(id: string, transactionRepo: TransactionRepository): StorageResult<boolean>`: ลบหมวดหมู่ โดยจะตรวจสอบว่า `transactionRepo.countByCategoryId(id) === 0` หากยังมีรายการอยู่จะส่งกลับข้อผิดพลาด `CategoryInUseError` (US-09)
  - `initializeDefaultCategories(): void`: สร้างหมวดหมู่เริ่มต้นหากเพิ่งเปิดใช้งานครั้งแรก

---

### 2.4 `AnalyticsEngine` (`src/services/analytics/AnalyticsEngine.ts`)
- **หน้าที่**: ประมวลผลและคำนวณทางสถิติ/คณิตศาสตร์ทางการเงินแบบ Pure Functions
- **เมธอดหลัก**:
  - `calculateSummary(transactions: Transaction[]): FinancialSummary`: คำนวณรายรับรวม, รายจ่ายรวม, ยอดคงเหลือสุทธิ และจำนวนรายการ ($O(n)$)
  - `calculateCategoryBreakdown(transactions: Transaction[], categories: Category[], type: 'expense' | 'income'): CategoryBreakdownItem[]`: รวมยอดเงินและคำนวณร้อยละตามหมวดหมู่
  - `filterTransactions(transactions: Transaction[], filter: TransactionFilter, categories: Category[]): Transaction[]`: กรองรายการตามช่วงเวลา ประเภท หมวดหมู่ และการค้นหาข้อความ

---

### 2.5 `excelSanitizer` (`src/services/excel/excelSanitizer.ts`)
- **หน้าที่**: ป้องกัน Formula Injection ในไฟล์สเปรดชีต (US-13)
- **เมธอดหลัก**:
  - `sanitizeForExcel(value: unknown): string`: เติม `'` นำหน้าข้อความที่ขึ้นต้นด้วย `=`, `+`, `-`, `@`, `\t`, `\r`

---

### 2.6 `ExcelExportService` (`src/services/excel/ExcelExportService.ts`)
- **หน้าที่**: สร้าง Workbook และส่งออกไฟล์ `.xlsx` 2 ชีท โดยใช้ไลบรารี `exceljs`
- **เมธอดหลัก**:
  - `generateExcelWorkbook(payload: ExcelExportPayload): Promise<Blob>`:
    - **Sheet 1 ("ภาพรวมและรายรับ")**: ส่วนหัวสรุปการเงิน, ตารางรายการรายรับ พร้อมฟอร์แมตตัวเลข `#,##0.00` และแถวสรุปผลรวม
    - **Sheet 2 ("รายการรายจ่าย")**: ตารางสรุปยอดแยกตามหมวดหมู่รายจ่าย, ตารางรายการรายจ่ายทั้งหมด พร้อมแถวสรุปผลรวม
    - ประยุกต์ใช้สี Palette ที่สบายตา, ตัวหนาในส่วนหัว, เส้นขอบตารางบาง, และความกว้างคอลัมน์ที่เหมาะสม
  - `downloadExcelFile(blob: Blob, filename: string): void`: สั่งให้เบราว์เซอร์ดาวน์โหลดไฟล์อัตโนมัติ

---

### 2.7 `BackupRestoreService` (`src/services/backup/BackupRestoreService.ts`)
- **หน้าที่**: ส่งออกและนำเข้าข้อมูลสำรองในรูปแบบ JSON (US-12)
- **เมธอดหลัก**:
  - `exportBackup(transactions: Transaction[], categories: Category[]): BackupData`: สร้างอ็อบเจกต์สำรองข้อมูลพร้อมระบุเวอร์ชันและวันเวลา
  - `validateAndParseBackup(jsonString: string): Result<BackupData, ValidationError>`: ตรวจสอบความถูกต้องของ JSON ด้วย Zod Schema
  - `restoreBackup(backupData: BackupData, storage: StorageService): StorageResult<boolean>`: เขียนข้อมูลลง LocalStorage อย่างปลอดภัย
