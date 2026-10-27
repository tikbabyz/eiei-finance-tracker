# แผนผังการจับคู่เรื่องราวผู้ใช้กับหน่วยงาน (Unit of Work Story Map)
# ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker) บน Next.js

เอกสารนี้ระบุการจับคู่ระหว่าง **User Stories (US-01 ถึง US-14)** จาก `stories.md` เข้ากับ **Units of Work (Unit 1: `core-engine` และ Unit 2: `web-ui`)** เพื่อให้มั่นใจว่าทุกฟังก์ชันได้รับการพัฒนาและทดสอบครบถ้วน

---

## 1. ตารางการจับคู่เรื่องราวผู้ใช้ (Story Mapping Matrix)

| User Story ID | หัวข้อเรื่องราวผู้ใช้ (Story Title) | Unit 1: `core-engine` | Unit 2: `web-ui` |
|---|---|:---:|:---:|
| **US-01** | บันทึกรายการรายรับใหม่ (Record New Income) | Data Schema, Storage Repository | Transaction Form & Validation UI |
| **US-02** | บันทึกรายการรายจ่ายใหม่ (Record New Expense) | Data Schema, Storage Repository | Transaction Form & Visual Indicators |
| **US-03** | แก้ไขและลบรายการธุรกรรม (Edit & Delete Transaction) | Repository CRUD Methods | Confirm Delete Modal, Edit Flow |
| **US-04** | ค้นหาและดูรายการธุรกรรม (Search & Browse) | Query & Filter Engine | Filter Bar, Search Input, Table UI |
| **US-05** | ดูสรุปยอดเงินคงเหลือสุทธิ (Financial Summary Cards) | AnalyticsEngine Calculation | Summary Cards Rendering & Colors |
| **US-06** | กรองข้อมูลตามช่วงเวลา (Filter by Time Periods) | Date Filter Logic | TimeFilterBar & Active State UI |
| **US-07** | ดูแผนภูมิสัดส่วนค่าใช้จ่าย (Spending Breakdown Charts) | Category Breakdown Calculation | Donut & Bar Charts Visualization |
| **US-08** | สร้างหมวดหมู่ใหม่ (Create Custom Category) | Category Repository & Defaults | Category Form Modal & Palette Picker |
| **US-09** | ป้องกันการลบหมวดหมู่ที่มีรายการผูกอยู่ (Category Guard) | Integrity Guard Logic in Repo | Category Guard Alert Dialog |
| **US-10** | ส่งออกไฟล์ Excel 2 ชีท (.xlsx) (Multi-Sheet Formatted) | ExcelExportService (`exceljs`) | Excel Export Card & Trigger Button |
| **US-11** | ส่งออกรายงานตามตัวกรองที่เลือก (Filtered Export) | Filtered Excel Builder | Filter Selection UI for Export |
| **US-12** | ส่งออกและกู้คืนไฟล์ JSON (Backup & Restore) | BackupRestoreService & Zod | JSON Export/Import UI & File Input |
| **US-13** | ป้องกัน Excel Formula Injection (Sanitization) | Formula Sanitizer Function & PBT | Sanitized Output in Excel Cells |
| **US-14** | จัดการกรณีพื้นที่จัดเก็บเต็มหรือผิดพลาด (Storage Resiliency) | Storage Quota & Error Catching | Toast & Friendly Error Notification |

---

## 2. การจัดสรรงานและการทดสอบในแต่ละ Unit (Test Allocations)

### 2.1 ขอบเขตการทดสอบใน Unit 1 (`core-engine`):
- **Unit Tests**:
  - `TransactionRepository` CRUD operations
  - `CategoryRepository` CRUD operations and default categories integrity
  - `AnalyticsEngine` summary and breakdown calculations
  - `excelSanitizer` escaping formulas starting with `=`, `+`, `-`, `@`
  - `BackupRestoreService` export and schema validation
- **Property-Based Testing (PBT) ด้วย `fast-check`**:
  - **Invariant 1**: `Net Balance == Total Income - Total Expense` สำหรับชุดข้อมูลธุรกรรมสุ่มขนาด 0 - 10,000 รายการ
  - **Invariant 2**: `Sum(Category Amount) == Total Expense` สำหรับทุกหมวดหมู่
  - **Round-trip 1**: `BackupExport -> JSON -> BackupImport` ต้องได้ข้อมูลเดิมตรงกัน 100%
  - **Round-trip 2**: `FormulaSanitize(String)` ต้องไม่ขึ้นต้นด้วย `=`, `+`, `-`, `@` แต่คงข้อความเดิมครบถ้วน

### 2.2 ขอบเขตการทดสอบใน Unit 2 (`web-ui`):
- **Component & Integration Tests**:
  - การสลับแท็บเมนู 4 แท็บ (`TabNavigation`)
  - การกรอกฟอร์มบันทึกรายการและการแสดงผลในตาราง
  - การเลือกตัวกรองเวลาและข้อมูลในแดชบอร์ดอัปเดตแบบ Realtime
  - การเปิด/ปิด Modal และการยืนยันการลบ
  - การกดปุ่ม Export Excel และแสดงผลสถานะ Loading จนสำเร็จ
  - Responsive layout และการแสดงผลบนอุปกรณ์หน้าจอขนาดต่างๆ
