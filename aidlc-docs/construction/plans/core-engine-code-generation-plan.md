# แผนการสร้างโค้ด (Code Generation Plan) - Unit 1: `core-engine`
# ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker) บน Next.js

---

## 1. บริบทและขอบเขตของหน่วยการทำงาน (Unit Context & Scope)

- **ชื่อ Unit**: `core-engine` (Unit 1 จาก 2 หน่วยการทำงาน)
- **ตำแหน่งจัดเก็บโค้ด (Code Location)**: รูทของพื้นที่ทำงาน (`d:/chutima/CPK/src/`, `d:/chutima/CPK/tests/`) **ห้ามสร้างใน aidlc-docs/**
- **ตำแหน่งเอกสารสรุปผล**: `d:/chutima/CPK/aidlc-docs/construction/core-engine/code/`
- **การเชื่อมโยง User Stories (Story Traceability)**:
  - **US-01 & US-02**: โครงสร้างข้อมูลธุรกรรมรายรับและรายจ่าย (`Transaction`, `Zod` schemas)
  - **US-03**: การจัดการแก้ไขและลบธุรกรรมผ่าน `TransactionRepository`
  - **US-04 & US-06**: การสืบค้นและกรองข้อมูลธุรกรรมตามช่วงเวลา (`filterTransactions`)
  - **US-05 & US-07**: การคำนวณยอดสรุปทางการเงินและสัดส่วนหมวดหมู่ (`AnalyticsEngine`)
  - **US-08 & US-09**: การจัดการหมวดหมู่และการป้องกันการลบหมวดหมู่ที่มีรายการผูกอยู่ (**Category Deletion Guard**)
  - **US-10 & US-11**: การสร้างและส่งออกไฟล์ Excel 2 ชีท (.xlsx) ที่จัดรูปแบบสวยงาม (`ExcelExportService`)
  - **US-12**: การส่งออกและกู้คืนข้อมูล JSON พร้อมตรวจสอบความถูกต้องแบบ Atomic (`BackupRestoreService`)
  - **US-13**: การป้องกัน Excel Formula Injection (`excelSanitizer`)
  - **US-14**: การดักจับและจัดการข้อผิดพลาดพื้นที่จัดเก็บเต็ม (`StorageService` Quota Handling)

---

## 2. ลำดับขั้นตอนการสร้างโค้ดและการทดสอบ (Sequential Generation Steps)

- [x] **ขั้นตอนที่ 1 (Project Setup)**: เริ่มต้นสร้างโครงสร้างโปรเจกต์ Next.js ในไดเรกทอรีรูท (`d:/chutima/CPK`) โดยใช้คำสั่ง:
  ```bash
  npx -y create-next-app@latest ./ --typescript --no-tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --disable-git --yes
  ```
- [x] **ขั้นตอนที่ 2 (Dependencies Installation)**: ติดตั้งไลบรารีที่จำเป็นสำหรับ Unit 1:
  - `exceljs`: สำหรับสร้างไฟล์สเปรดชีต Excel 2 ชีทพร้อมสไตล์และตัวเลขสกุลเงิน
  - `zod`: สำหรับการตรวจสอบสกีมาและ Runtime Validation
  - `vitest`: เครื่องมือรัน Unit Tests และ Property-Based Tests
  - `fast-check`: เครื่องมือสำหรับ Property-Based Testing
  - `lucide-react`: สำหรับไอคอนหมวดหมู่
- [x] **ขั้นตอนที่ 3 (Domain Types & Schemas)**: สร้างไฟล์ Type Definitions และ Zod Schemas:
  - `src/types/transaction.ts`: `Transaction`, `TransactionType`, `TransactionSchema`, `CreateTransactionDTO`
  - `src/types/category.ts`: `Category`, `CategorySchema`, `CreateCategoryDTO`
  - `src/types/analytics.ts`: `FinancialSummary`, `CategoryBreakdownItem`, `TransactionFilter`
  - `src/types/excel.ts`: `ExcelExportPayload`, `ExcelSheetConfig`
  - `src/types/backup.ts`: `BackupData`, `BackupDataSchema`
- [x] **ขั้นตอนที่ 4 (Constants & Defaults)**: สร้างค่าคงที่ระบบและหมวดหมู่ตั้งต้น:
  - `src/constants/defaultCategories.ts`: หมวดหมู่รายรับ 5 หมวดหมู่ และรายจ่าย 8 หมวดหมู่ พร้อมโค้ดสีและไอคอนมาตรฐาน
  - `src/constants/storageKeys.ts`: Key สำหรับ LocalStorage (`cpk_transactions`, `cpk_categories`)
- [x] **ขั้นตอนที่ 5 (Storage Service)**: พัฒนาตัวจัดการ LocalStorage ที่ทนทาน:
  - `src/services/storage/StorageService.ts`: Wrapper ครอบ LocalStorage พร้อมดักจับ `QuotaExceededError` และคืนค่าแบบ Result Object
- [x] **ขั้นตอนที่ 6 (Repositories)**: พัฒนา Data Access Repositories:
  - `src/services/storage/TransactionRepository.ts`: CRUD ธุรกรรม และเมธอด `countByCategoryId`
  - `src/services/storage/CategoryRepository.ts`: CRUD หมวดหมู่ พร้อมระบบตรวจสอบ **Category Deletion Guard** (US-09) ป้องกันการลบหมวดหมู่ที่มีธุรกรรมผูกอยู่
- [x] **ขั้นตอนที่ 7 (Analytics Engine)**: พัฒนาเครื่องมือคำนวณทางการเงินแบบ Pure Functions:
  - `src/services/analytics/AnalyticsEngine.ts`: `calculateSummary`, `calculateCategoryBreakdown`, `filterTransactions`, `formatCurrency`
- [x] **ขั้นตอนที่ 8 (Formula Sanitizer)**: พัฒนาตัวป้องกัน Excel Formula Injection:
  - `src/services/excel/excelSanitizer.ts`: ฟังก์ชัน `sanitizeForExcel` เติม `'` นำหน้าอักขระ `=`, `+`, `-`, `@`, `\t`, `\r`
- [x] **ขั้นตอนที่ 9 (Excel Export Service)**: พัฒนาบริการสร้างไฟล์สเปรดชีต Excel 2 ชีท:
  - `src/services/excel/ExcelExportService.ts`: สร้าง Sheet 1 (สรุปภาพรวม + รายการรายรับ) และ Sheet 2 (สรุปตามหมวดหมู่ + รายการรายจ่าย) พร้อมสไตล์ สีหัวตาราง เส้นขอบ และตัวเลข `#,##0.00`
- [x] **ขั้นตอนที่ 10 (Backup & Restore Service)**: พัฒนาบริการสำรองและกู้คืนข้อมูล JSON:
  - `src/services/backup/BackupRestoreService.ts`: ฟังก์ชันส่งออก JSON และกู้คืนข้อมูลแบบ Atomic พร้อม Zod Validation
- [x] **ขั้นตอนที่ 11 (Unit Tests)**: สร้างชุดทดสอบยูนิตเทสต์ด้วย Vitest:
  - `tests/unit/excelSanitizer.test.ts`: ทดสอบการทำความสะอาดข้อความสูตรคำนวณ
  - `tests/unit/analytics.test.ts`: ทดสอบการคำนวณยอดเงินและการกรองช่วงเวลา
  - `tests/unit/repositories.test.ts`: ทดสอบ CRUD ธุรกรรม และ Category Deletion Guard
  - `tests/unit/backup.test.ts`: ทดสอบการส่งออกและการตรวจสอบสกีมาไฟล์สำรอง
  - `tests/unit/excelExport.test.ts`: ทดสอบการสร้าง Excel Workbook Blob
- [x] **ขั้นตอนที่ 12 (Property-Based Tests)**: สร้างชุดทดสอบคุณสมบัติคงสภาพด้วย `fast-check`:
  - `tests/pbt/analytics.property.test.ts`: พิสูจน์ Invariant `Net Balance === Total Income - Total Expense` และ `Category Sum === Total Expense`
  - `tests/pbt/sanitizer.property.test.ts`: พิสูจน์ Safety Property และ Idempotency ของ `sanitizeForExcel`
  - `tests/pbt/backup.property.test.ts`: พิสูจน์ Round-Trip Identity Property ของ Backup & Restore
- [x] **ขั้นตอนที่ 13 (Test Execution & Verification)**: รันชุดการทดสอบทั้งหมดด้วย `npm test` / `npx vitest run` และยืนยันว่าผ่าน 100%
- [x] **ขั้นตอนที่ 14 (Documentation Summary)**: สรุปผลการสร้างโค้ดและรายการไฟล์ทั้งหมดใน `aidlc-docs/construction/core-engine/code/code-summary.md`

---

## 3. เกณฑ์ความสำเร็จของแผนงาน (Completion Criteria)
- แผนการสร้างโค้ดนี้เป็นแหล่งอ้างอิงความจริงหนึ่งเดียว (Single Source of Truth)
- ทุกขั้นตอนมีหมายเลขกำกับชัดเจนและมีเช็คบ็อกซ์ `[ ]`
- ได้รับการอนุมัติอย่างชัดแจ้งจากผู้ใช้งานก่อนเริ่มเขียนโค้ด
