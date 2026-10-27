# เลเยอร์การให้บริการและการประสานงาน (Services & Orchestration Layer)
# ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker)

---

## 1. นิยามบริการ (Service Definitions & Responsibilities)

### 1.1 LocalStorageService (Persistence Engine)
- **หน้าที่รับผิดชอบ**:
  - เป็นตัวกลางเพียงหนึ่งเดียว (Single Source of Truth for I/O) ในการติดต่อกับ `window.localStorage`
  - ทำการ Serialize / Deserialize ข้อมูล JSON พร้อม Schema Version Tag (`app_version: 1`)
  - ตรวจจับข้อผิดพลาด `QuotaExceededError` และส่ง Event หรือแจ้งเตือนให้แอปพลิเคชันทราบ
  - มีฟังก์ชันคำนวณขนาดพื้นที่จัดเก็บ (Storage Usage Calculation)

### 1.2 AnalyticsService (Financial Calculation Engine)
- **หน้าที่รับผิดชอบ**:
  - ออกแบบเป็น **Pure Functions** เพื่อให้ง่ายต่อการทดสอบ Property-Based Testing (PBT)
  - คำนวณสรุปทางการเงิน (Total Income, Total Expense, Net Balance)
  - คำนวณสัดส่วนค่าใช้จ่ายแยกตามหมวดหมู่ (เปอร์เซ็นต์, ยอดเงินรวม, จำนวนครั้งที่ทำรายการ)
  - กรองข้อมูลตามเงื่อนไขเวลา (วัน, สัปดาห์, เดือน, ปี, ช่วงวันที่กำหนดเอง)

### 1.3 ExcelExportService (Multi-Sheet Workbook Builder)
- **หน้าที่รับผิดชอบ**:
  - จัดการสร้างไฟล์ `.xlsx` ผ่าน Library `exceljs`
  - สร้างโครงสร้าง 2 ชีท:
    - **ชีทที่ 1: ภาพรวมและรายรับ (Overview & Income)**
    - **ชีทที่ 2: รายการรายจ่าย (Expenses)**
  - จัดการสไตล์เซลล์ (สีพื้นหลังหัวตาราง, เส้นขอบตาราง, ตัวหนา, ฟอนต์ภาษาไทย)
  - กำหนด Cell Formatting: ตัวเลขทางการเงิน `#,##0.00` และรูปแบบวันที่
  - เพิ่มสูตรคำนวณยอดรวม (Auto Sum Formulas) ในแถวสรุป
  - Sanitization: ป้องกัน Formula Injection โดยการ Escape อักขระ `=, +, -, @`

### 1.4 BackupRestoreService (Disaster Recovery Engine)
- **หน้าที่รับผิดชอบ**:
  - รองรับเป้าหมาย RTO/RPO: Hours ตามข้อกำหนด Resiliency Baseline (RES-02)
  - ดึงข้อมูลทั้งหมด (Transactions + Categories + Metadata) สร้างเป็นไฟล์ JSON และสั่งดาวน์โหลด
  - ตรวจสอบโครงสร้างไฟล์นำเข้า (Import JSON) ด้วย Zod Schema เพื่อป้องกันข้อมูลเสียหาย
  - ปฏิบัติการ Atomic Restore: ตรวจสอบข้อมูลให้สมบูรณ์ 100% ก่อนบันทึกลง LocalStorage

---

## 2. รูปแบบการประสานงานของบริการ (Service Orchestration Patterns)

### 2.1 วงจรการบันทึกรายการธุรกรรม (Transaction Creation Flow)
```
[User submits TransactionForm]
        |
        v
[Zod Schema Validation] ---> (Error: Show form validation messages)
        | (Valid)
        v
[useTransactions Hook]
        |
        v
[TransactionRepository.create()]
        |
        v
[StorageService.setItem()] ---> (QuotaExceededError: Notify user via Toast)
        | (Success)
        v
[FinanceContext State Updates]
        |
        +---> [SummaryCards Re-renders via AnalyticsEngine]
        +---> [SpendingDonutChart Re-renders]
        +---> [TransactionTable Re-renders]
```

### 2.2 วงจรการส่งออกไฟล์ Excel 2 ชีท (Excel Export Flow)
```
[User clicks "Export Excel" in Export Tab]
        |
        v
[useExcelExport Hook sets isExporting = true]
        |
        v
[ExcelExportService.exportToExcel(transactions, categories, filter)]
        |
        +---> [Step 1: Sanitize Strings for Formula Injection (=, +, -, @)]
        +---> [Step 2: Create Workbook with exceljs]
        +---> [Step 3: Build Sheet 1 - Overview & Income with formatted styles]
        +---> [Step 4: Build Sheet 2 - Expenses with category summary & items]
        +---> [Step 5: Generate Buffer & Trigger Browser Download]
        |
        v
[useExcelExport Hook sets isExporting = false]
        |
        v
[Toast Notification: "ดาวน์โหลดไฟล์ Excel เรียบร้อยแล้ว"]
```

### 2.3 วงจรการสำรองและกู้คืนข้อมูล (Backup & Restore Flow)
```
--- Backup Export Flow ---
[User clicks "ดาวน์โหลดไฟล์สำรอง"]
        |
        v
[BackupRestoreService.exportBackup()]
        |
        v
[Download JSON File: "cpk_finance_backup_[timestamp].json"]

--- Restore Import Flow ---
[User uploads JSON file]
        |
        v
[FileReader reads text content]
        |
        v
[BackupRestoreService.validateBackupFile()]
        |
        +---> (Invalid: Alert user with schema error details)
        |
        v (Valid)
[Show Confirmation Dialog: สรุปจำนวนรายการที่จะถูกแทนที่]
        |
        v (User confirms)
[TransactionRepository.importAll() & CategoryRepository.importAll()]
        |
        v
[StorageService.setItem()]
        |
        v
[Refresh Global State & Toast: "กู้คืนข้อมูลสำเร็จ"]
```
