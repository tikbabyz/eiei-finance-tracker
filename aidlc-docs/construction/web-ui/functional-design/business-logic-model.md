# เอกสารโมเดลตรรกะการนำเสนอ (Presentation & State Logic Model)
# Unit 2: `web-ui` - ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker)

เอกสารนี้ระบุโมเดลการจัดการ State ของแอปพลิเคชัน (State Management Architecture), วงจรชีวิตของข้อมูล (Data Flow Lifecycle), และการเชื่อมต่อระหว่าง React UI กับ Unit 1 (`core-engine`)

---

## 1. ผังการไหลของข้อมูลและ State (Reactive State Architecture)

```
+--------------------------------------------------------------------------------------------------+
|                                    REACT PRESENTATION LAYER                                      |
|                                                                                                  |
|   +------------------------------------------------------------------------------------------+   |
|   | FinanceContext (`src/context/FinanceContext.tsx`)                                         |   |
|   | - State: transactions[], categories[], filter, activeTab, theme, toasts[]                |   |
|   +------------------------------------------------------------------------------------------+   |
|             |                                   |                                   |            |
|             v                                   v                                   v            |
|   +-------------------+               +-------------------+               +-------------------+  |
|   | useTransactions() |               | useCategories()   |               | useAnalytics()    |  |
|   +-------------------+               +-------------------+               +-------------------+  |
|             |                                   |                                   |            |
+-------------|-----------------------------------|-----------------------------------|------------+
              | (Calls)                           | (Calls)                           | (Computes)
+-------------v-----------------------------------v-----------------------------------v------------+
|                                      UNIT 1: CORE-ENGINE                                         |
|                                                                                                  |
|   +-------------------+               +-------------------+               +-------------------+  |
|   | TransactionRepo   |               | CategoryRepo      |               | AnalyticsEngine   |  |
|   | (CRUD & Storage)  |               | (Guard & Defaults)|               | (Pure Functions)  |  |
|   +-------------------+               +-------------------+               +-------------------+  |
|                                                                                                  |
|   +-----------------------------------+               +-----------------------------------+      |
|   | ExcelExportService + Sanitizer    |               | BackupRestoreService (Zod)        |      |
|   +-----------------------------------+               +-----------------------------------+      |
+--------------------------------------------------------------------------------------------------+
```

---

## 2. โมเดลการจัดการ State (`FinanceContext`)

### 2.1 โครงสร้าง State กลางของแอปพลิเคชัน
```typescript
export interface FinanceContextType {
  // ข้อมูลหลัก
  transactions: Transaction[];
  categories: Category[];
  filter: TransactionFilter;
  activeTab: TabType;
  theme: 'light' | 'dark';
  toasts: ToastMessage[];

  // ผลลัพธ์การคำนวณแบบ Realtime
  filteredTransactions: Transaction[];
  summary: FinancialSummary;
  categoryBreakdown: CategoryBreakdownItem[];

  // Action Dispatches
  setActiveTab: (tab: TabType) => void;
  setFilter: (filter: TransactionFilter) => void;
  toggleTheme: () => void;
  addToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  removeToast: (id: string) => void;

  // Transaction Operations
  addTransaction: (dto: CreateTransactionDTO) => Promise<boolean>;
  updateTransaction: (id: string, dto: UpdateTransactionDTO) => Promise<boolean>;
  deleteTransaction: (id: string) => Promise<boolean>;

  // Category Operations
  addCategory: (dto: CreateCategoryDTO) => Promise<boolean>;
  updateCategory: (id: string, dto: UpdateCategoryDTO) => Promise<boolean>;
  deleteCategory: (id: string) => Promise<{ success: boolean; linkedCount?: number }>;

  // Excel & Backup Operations
  exportExcel: () => Promise<void>;
  exportBackupJson: () => void;
  restoreBackupJson: (jsonString: string) => Promise<boolean>;
}
```

---

## 3. วงจรการทำงานเมื่อเกิดการเปลี่ยนแปลงข้อมูล (Reactive Event Flows)

### 3.1 การบันทึกรายการธุรกรรมใหม่ (Transaction Creation Flow)
1. ผู้ใช้กรอกข้อมูลใน `TransactionForm` และกดปุ่ม "บันทึกรายการ"
2. ฟอร์มเรียก `addTransaction(dto)` ใน Context
3. Context ส่งข้อมูลให้ `TransactionRepository.create(dto)` ใน Unit 1
4. หากสำเร็จ:
   - อัปเดต `transactions` state ใน Context
   - `useAnalytics` คำนวณยอดสรุป `FinancialSummary` และ `CategoryBreakdown` ใหม่ทันที
   - แดชบอร์ด การ์ดตัวเลข และชาร์ตวงกลมอัปเดตแบบ Realtime
   - แสดง Toast สีเขียว: *"บันทึกรายการเรียบร้อยแล้ว"*
   - รีเซ็ตค่าฟอร์มกลับเป็นค่าเริ่มต้น

### 3.2 การพยายามลบหมวดหมู่ (Category Deletion Flow with Guard)
1. ผู้ใช้กดปุ่มลบหมวดหมู่ในแท็บ Categories
2. Context เรียก `CategoryRepository.delete(id)` ใน Unit 1
3. หากมีธุรกรรมผูกอยู่:
   - `CategoryRepository` ส่งกลับ `{ success: false, error: { code: 'CATEGORY_IN_USE', details: { linkedCount } } }`
   - UI เปิดกล่องข้อความ `CategoryDeleteGuardDialog` แจ้งเตือนผู้ใช้ทันที (US-09)
   - ไม่ลบหมวดหมู่ และไม่ส่งผลกระทบต่อข้อมูลเดิม
4. หากไม่มีรายการผูกอยู่:
   - ลบหมวดหมู่ออกจาก LocalStorage
   - อัปเดต `categories` state ใน Context
   - แสดง Toast: *"ลบหมวดหมู่เรียบร้อยแล้ว"*

### 3.3 การส่งออกไฟล์ Excel 2 ชีท (Excel Export Flow)
1. ผู้ใช้เลือกช่วงเวลาในแท็บ Export และกดปุ่ม "ดาวน์โหลดรายงาน Excel"
2. แสดงสถานะ Loading บนปุ่มดาวน์โหลด
3. รวบรวมข้อมูลรายการธุรกรรมและข้อมูลสรุปที่ผ่านการกรองแล้ว
4. เรียก `ExcelExportService.generateExcelBlob(payload)` ใน Unit 1
5. เมื่อได้ Blob แล้ว สั่งให้เบราว์เซอร์ดาวน์โหลดไฟล์อัตโนมัติ
6. แสดง Toast สำเร็จ: *"ส่งออกไฟล์ Excel เรียบร้อยแล้ว"*

---

## 4. ระบบการจัดการธีมและการแสดงผล (Theme & Visual Pipeline)
- จัดเก็บโหมดธีมใน LocalStorage (`cpk_theme`)
- เพิ่ม Class `dark` บน `document.documentElement` เมื่ออยู่ในโหมดมืด
- ปรับเปลี่ยนโทนสีของ Custom SVG Charts ให้อ่านง่ายและกลมกลืนกับธีมโดยอัตโนมัติ
