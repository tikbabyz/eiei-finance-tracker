# เอกสารนิยามหน่วยการทำงาน (Units of Work Definition)
# ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker) บน Next.js

---

## 1. ภาพรวมการแบ่งหน่วยการทำงาน (Decomposition Overview)

ตามผลการวิเคราะห์และข้อตกลงในแผนงาน ระบบถูกแบ่งออกเป็น **2 หน่วยการทำงานที่ประสานกัน (2 Cohesive Units)** ตามลำดับการพัฒนาแบบ **Core First**:

```
+-------------------------------------------------------------+
|  Unit 1: core-engine (Core Domain, Storage & Services)      |
|  - Data Models, Zod Schemas & Types                         |
|  - LocalStorage Repository (with Schema Versioning)         |
|  - Analytics & Calculation Engine (Pure Functions)          |
|  - Excel Export Service (exceljs + Formula Sanitizer)       |
|  - Backup & Restore Service (JSON Validation)               |
|  - Property-Based Testing (fast-check) & Unit Tests         |
+-------------------------------------------------------------+
                              |
                              v (Provides core services & types)
+-------------------------------------------------------------+
|  Unit 2: web-ui (Presentation & Next.js Application)        |
|  - Next.js App Router Layout & Global CSS Design System     |
|  - Multi-Tab Navigation (Dashboard, Trans, Cats, Export)    |
|  - Dashboard Tab: Summary Cards & Interactive Charts        |
|  - Transactions Tab: Form with Validation & Filtered Table  |
|  - Categories Tab: Management List & Guard Dialog           |
|  - Export Tab: Excel Download Card & Backup/Restore UI      |
|  - FinanceContext & Custom Hooks Integration                |
+-------------------------------------------------------------+
```

---

## 2. รายละเอียดของแต่ละหน่วยการทำงาน (Unit Details)

### 2.1 Unit 1: `core-engine` (Core Domain, Storage & Services)
- **ประเภทของ Unit**: Core Logic & Service Layer
- **ขอบเขตความรับผิดชอบ (Responsibilities)**:
  1. นิยาม TypeScript Interfaces และ Type Definitions (`Transaction`, `Category`, `FinancialSummary`, `DateFilter`, `BackupData`)
  2. สร้าง Zod Schemas สำหรับตรวจสอบความถูกต้องของข้อมูล (Input Validation & Schema Integrity)
  3. สร้าง `StorageService`, `TransactionRepository`, และ `CategoryRepository` จัดการอ่าน-เขียน LocalStorage พร้อม Versioning และรองรับ QuotaExceededError
  4. สร้าง `AnalyticsEngine` (Pure Functions) คำนวณรายรับรวม, รายจ่ายรวม, ยอดสุทธิ และสัดส่วนหมวดหมู่
  5. สร้าง `ExcelExportService` สร้างไฟล์ `.xlsx` 2 ชีท (Overview & Income, Expenses) พร้อมจัดสไตล์ สี เส้นขอบ และ Cell Formatting
  6. สร้าง `excelSanitizer` ป้องกัน CSV/Excel Formula Injection (Escape อักขระ `=, +, -, @`)
  7. สร้าง `BackupRestoreService` สำหรับ Export/Import ข้อมูล JSON
  8. พัฒนาชุดทดสอบ Unit Tests และ Property-Based Tests (PBT) ด้วย Vitest และ `fast-check` ตรวจสอบ Invariant Properties และ Round-trip Properties
- **ส่งมอบ (Deliverables)**:
  - `src/types/*.ts`
  - `src/constants/defaultCategories.ts`
  - `src/services/storage/*.ts`
  - `src/services/analytics/*.ts`
  - `src/services/excel/*.ts`
  - `src/services/backup/*.ts`
  - `tests/unit/*.test.ts`
  - `tests/pbt/*.property.test.ts`

---

### 2.2 Unit 2: `web-ui` (Presentation & Next.js Application)
- **ประเภทของ Unit**: UI Presentation & User Experience Layer
- **ขอบเขตความรับผิดชอบ (Responsibilities)**:
  1. ติดตั้งและปรับแต่ง Next.js App Router, ฟอนต์ภาษาไทย (Kanit/Prompt) และไอคอน
  2. สร้าง Design System ใน `globals.css` (CSS Variables, Glassmorphism, Micro-animations, Dark/Light Mode, Responsive Grid)
  3. สร้าง `FinanceContext` และ Custom Hooks (`useTransactions`, `useCategories`, `useAnalytics`, `useExcelExport`, `useBackupRestore`) เชื่อมต่อกับ Core Engine
  4. สร้างโครงสร้าง `AppLayout`, `Header`, และ `TabNavigation` (4 แท็บ)
  5. พัฒนา **แท็บที่ 1 (Dashboard)**: `SummaryCards`, `TimeFilterBar`, `SpendingDonutChart`, `IncomeExpenseBarChart`
  6. พัฒนา **แท็บที่ 2 (Transactions)**: `TransactionForm`, `TransactionTable`, `TransactionItemRow`, `ConfirmDeleteModal`
  7. พัฒนา **แท็บที่ 3 (Categories)**: `CategoryList`, `CategoryFormModal`, `CategoryDeleteGuardDialog`
  8. พัฒนา **แท็บที่ 4 (Export & Settings)**: `ExcelExportCard`, `BackupRestoreCard`, `StorageStatusIndicator`
  9. ทดสอบการทำงานแบบบูรณาการ (Integration Verification) และตรวจสอบความลื่นไหลของหน้าเว็บ
- **ส่งมอบ (Deliverables)**:
  - `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`
  - `src/context/FinanceContext.tsx`
  - `src/hooks/*.ts`
  - `src/components/layout/*.tsx`
  - `src/components/dashboard/*.tsx`
  - `src/components/transactions/*.tsx`
  - `src/components/categories/*.tsx`
  - `src/components/export/*.tsx`
  - `src/components/ui/*.tsx`

---

## 3. กลยุทธ์การจัดระเบียบโค้ด (Code Organization Strategy - Greenfield)

โปรเจกต์ใช้โครงสร้างแบบ **Layered Modular Structure** ภายใน `src/`:
- `src/types/`: ศูนย์รวม Type Definitions และ Zod Schemas
- `src/constants/`: ค่าคงที่ระบบและหมวดหมู่เริ่มต้น
- `src/services/`: ตรรกะทางธุรกิจและ Data Access Repositories
- `src/context/`: Global React State Context
- `src/hooks/`: Custom React Hooks
- `src/components/`: คอมโพเนนต์ UI จัดกลุ่มตามฟังก์ชันการทำงาน (layout, dashboard, transactions, categories, export, ui)
- `tests/`: ชุดทดสอบ Unit Tests และ Property-Based Tests
