# สถาปัตยกรรมระดับแอปพลิเคชันฉบับรวม (Application Design Consolidated)
# ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker) บน Next.js

---

## 1. บทสรุปการออกแบบสถาปัตยกรรม (Architectural Summary)

ระบบเว็บรายรับ-รายจ่าย ถูกออกแบบเป็น **Client-First Layered Architecture** บนเฟรมเวิร์ก **Next.js (App Router, TypeScript)** โดยคำนึงถึงประสบการณ์ใช้งานที่ลื่นไหล ความเป็นส่วนตัวของข้อมูล และความถูกต้องแม่นยำในการคำนวณและการส่งออกไฟล์ Excel

### สรุปการตัดสินใจทางสถาปัตยกรรมตามผลการตอบคำถามของผู้ใช้:
1. **State Management**: ใช้ **React Context API ร่วมกับ Custom Hooks** และ Repository Pattern จัดการสถานะแบบรวมศูนย์ ไม่ต้องพึ่งพา External Library ขนาดใหญ่
2. **Storage Layer**: ใช้ **Repository Pattern** (`TransactionRepository`, `CategoryRepository`) ผ่าน `StorageService` พร้อมกลไก Schema Versioning และตรวจจับ Quota Error
3. **UI Layout**: ใช้รูปแบบ **Multi-Tab Navigation** แยก 4 หน้าจอชัดเจน:
   - แท็บ 1: แดชบอร์ดสรุปภาพรวมและกราฟวิเคราะห์ (Dashboard)
   - แท็บ 2: บันทึกและดูตารางรายการรายรับ-รายจ่าย (Transactions)
   - แท็บ 3: จัดการหมวดหมู่กำหนดเอง (Categories)
   - แท็บ 4: ส่งออกไฟล์ Excel และสำรองข้อมูล (Export & Settings)
4. **Excel Processing**: ใช้ **Client-Side Asynchronous Service** ผ่าน `exceljs` สร้างไฟล์ `.xlsx` 2 ชีทในตัวเบราว์เซอร์ พร้อมระบบป้องกัน Formula Injection และดาวน์โหลดอัตโนมัติ

---

## 2. โครงสร้างโฟลเดอร์ของซอร์สโค้ดในโปรเจกต์ (Project Directory Structure)

```text
<WORKSPACE-ROOT>/
├── src/
│   ├── app/
│   │   ├── layout.tsx             # Root Layout พร้อมกำหนดฟอนต์ภาษาไทยและ HTML Meta
│   │   ├── page.tsx               # หน้าหลัก Render AppLayout และ TabNavigation
│   │   └── globals.css            # Token สไตล์หลัก, ธีมสี, Glassmorphism, CSS Variables
│   │
│   ├── components/                # คอมโพเนนต์ส่วนติดต่อผู้ใช้ (UI Components)
│   │   ├── layout/
│   │   │   ├── AppLayout.tsx
│   │   │   ├── Header.tsx
│   │   │   └── TabNavigation.tsx
│   │   ├── dashboard/
│   │   │   ├── SummaryCards.tsx
│   │   │   ├── TimeFilterBar.tsx
│   │   │   ├── SpendingDonutChart.tsx
│   │   │   └── IncomeExpenseBarChart.tsx
│   │   ├── transactions/
│   │   │   ├── TransactionForm.tsx
│   │   │   ├── TransactionTable.tsx
│   │   │   ├── TransactionItemRow.tsx
│   │   │   └── ConfirmDeleteModal.tsx
│   │   ├── categories/
│   │   │   ├── CategoryList.tsx
│   │   │   ├── CategoryFormModal.tsx
│   │   │   └── CategoryDeleteGuardDialog.tsx
│   │   ├── export/
│   │   │   ├── ExcelExportCard.tsx
│   │   │   ├── BackupRestoreCard.tsx
│   │   │   └── StorageStatusIndicator.tsx
│   │   └── ui/                    # Reusable UI Primitives (ปุ่ม, การ์ด, กล่องข้อความ, ไอคอน)
│   │       ├── Button.tsx
│   │       ├── Card.tsx
│   │       ├── Modal.tsx
│   │       ├── Badge.tsx
│   │       └── Toast.tsx
│   │
│   ├── context/                   # Context & State Management
│   │   ├── FinanceContext.tsx
│   │   └── FinanceProvider.tsx
│   │
│   ├── hooks/                     # Custom Hooks
│   │   ├── useTransactions.ts
│   │   ├── useCategories.ts
│   │   ├── useAnalytics.ts
│   │   ├── useExcelExport.ts
│   │   └── useBackupRestore.ts
│   │
│   ├── services/                  # Business & Core Services
│   │   ├── storage/
│   │   │   ├── StorageService.ts
│   │   │   ├── TransactionRepository.ts
│   │   │   └── CategoryRepository.ts
│   │   ├── analytics/
│   │   │   └── AnalyticsEngine.ts
│   │   ├── excel/
│   │   │   ├── ExcelExportService.ts
│   │   │   └── excelSanitizer.ts
│   │   └── backup/
│   │       └── BackupRestoreService.ts
│   │
│   ├── types/                     # TypeScript Interfaces & Zod Schemas
│   │   ├── transaction.ts
│   │   ├── category.ts
│   │   ├── analytics.ts
│   │   ├── excel.ts
│   │   └── backup.ts
│   │
│   └── constants/                 # ค่าคงที่และหมวดหมู่เริ่มต้น
│       ├── defaultCategories.ts
│       └── appConfig.ts
│
├── tests/                         # ชุดการทดสอบ (Unit Tests & Property-Based Tests)
│   ├── unit/
│   │   ├── analytics.test.ts
│   │   └── storage.test.ts
│   └── pbt/
│       ├── invariant.property.test.ts
│       ├── roundtrip.property.test.ts
│       └── excel-sanitize.property.test.ts
│
└── aidlc-docs/                    # เอกสารระบบ AI-DLC ทั้งหมด
```

---

## 3. เอกสารอ้างอิงรายละเอียดในขั้นตอนนี้
- รายละเอียดคอมโพเนนต์: [components.md](file:///d:/chutima/CPK/aidlc-docs/inception/application-design/components.md)
- รายละเอียดเมธอดและประเภทข้อมูล: [component-methods.md](file:///d:/chutima/CPK/aidlc-docs/inception/application-design/component-methods.md)
- รายละเอียดเลเยอร์บริการ: [services.md](file:///d:/chutima/CPK/aidlc-docs/inception/application-design/services.md)
- แผนผังความสัมพันธ์และการพึ่งพา: [component-dependency.md](file:///d:/chutima/CPK/aidlc-docs/inception/application-design/component-dependency.md)
