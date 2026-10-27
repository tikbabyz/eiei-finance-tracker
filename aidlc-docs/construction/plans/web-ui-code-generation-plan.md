# แผนการสร้างโค้ด (Code Generation Plan) - Unit 2: `web-ui`
# ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker) บน Next.js

---

## 1. บริบทและขอบเขตของหน่วยการทำงาน (Unit Context & Scope)

- **ชื่อ Unit**: `web-ui` (Unit 2 จาก 2 หน่วยการทำงาน)
- **ตำแหน่งจัดเก็บโค้ด (Code Location)**: รูทของพื้นที่ทำงาน (`d:/chutima/CPK/src/`) **ห้ามสร้างใน aidlc-docs/**
- **ตำแหน่งเอกสารสรุปผล**: `d:/chutima/CPK/aidlc-docs/construction/web-ui/code/`
- **การเชื่อมโยง User Stories (Story Traceability)**:
  - **US-01 & US-02**: แบบฟอร์มบันทึกรายรับและรายจ่าย (`TransactionForm`)
  - **US-03**: การแก้ไขและยืนยันการลบรายการ (`EditTransactionModal`, `ConfirmDeleteModal`)
  - **US-04**: การค้นหาและดูรายการในตาราง (`TransactionTable`, Search Input)
  - **US-05**: การแสดงผลการ์ดสรุปยอดเงิน (`SummaryCards`)
  - **US-06**: การกรองข้อมูลตามช่วงเวลา (`TimeFilterBar`)
  - **US-07**: การแสดงผลแผนภูมิสัดส่วนค่าใช้จ่าย (`SpendingDonutChart`, `IncomeExpenseBarChart`)
  - **US-08**: การสร้างและแก้ไขหมวดหมู่ (`CategoryFormModal`, Color & Icon Picker)
  - **US-09**: การแจ้งเตือนป้องกันการลบหมวดหมู่ที่มีรายการผูกอยู่ (**Category Deletion Guard Dialog**)
  - **US-10 & US-11**: ส่วนควบคุมการส่งออกไฟล์ Excel 2 ชีท (.xlsx) ตามตัวกรอง (`ExcelExportCard`)
  - **US-12**: ส่วนควบคุมการส่งออกและกู้คืนไฟล์ JSON (`BackupRestoreCard`)
  - **US-13**: การแสดงผลข้อความในตารางและไฟล์ส่งออกที่ปลอดภัยจาก Formula Injection
  - **US-14**: การแสดงผลสถานะพื้นที่จัดเก็บและแจ้งเตือนโควตาเต็ม (`StorageStatusCard`, Toast Alerts)

---

## 2. ลำดับขั้นตอนการสร้างโค้ดและการทดสอบ (Sequential Generation Steps)

- [x] **ขั้นตอนที่ 1 (Styling Foundation & Design Tokens)**: พัฒนา `src/app/globals.css` ออกแบบดีไซน์ซิสเต็มเต็มรูปแบบด้วย Vanilla CSS:
  - CSS Custom Properties (:root & .dark variables)
  - Glassmorphism utilities (`.glass-card`, `.glass-surface`)
  - Micro-animations, Hover states, และ Button styles
  - Fluid Responsive Grid และ Layout utilities
- [x] **ขั้นตอนที่ 2 (Typography & Root Layout)**: ปรับแต่ง `src/app/layout.tsx`:
  - ติดตั้ง Google Fonts **Prompt** และ **Kanit** ผ่าน `next/font/google`
  - กำหนด Title และ Metadata เป็นภาษาไทย 100% พร้อมแยก Viewport ตามมาตรฐาน Next.js 16
  - ตั้งค่า `<html lang="th">`
- [x] **ขั้นตอนที่ 3 (Context & Custom Hooks)**: พัฒนาระบบจัดการ State:
  - `src/context/FinanceContext.tsx`: Global Context Provider เชื่อมโยง Core Engine พร้อม Hydration Guard
  - `src/hooks/useFinance.ts`: Custom Hook อำนวยความสะดวกในการเข้าถึง State
- [x] **ขั้นตอนที่ 4 (UI Primitives)**: สร้างคอมโพเนนต์ส่วนติดต่อผู้ใช้พื้นฐาน:
  - `src/components/ui/Button.tsx`: ปุ่มกดพร้อมสไตล์หลากหลาย (Primary, Danger, Success, Ghost) และ `data-testid`
  - `src/components/ui/Card.tsx`: กล่องการ์ดกระจกโปร่งแสง (Glassmorphic Card)
  - `src/components/ui/Modal.tsx`: หน้าต่างป็อปอัปพร้อม Backdrop Blur และ Esc-to-close
  - `src/components/ui/Badge.tsx`: ป้ายกำกับหมวดหมู่พร้อมไอคอนและสีประจำหมวดหมู่
  - `src/components/ui/Toast.tsx` & `ToastContainer.tsx`: ระบบแจ้งเตือนมุมบนขวาพร้อม Auto-Dismiss
- [x] **ขั้นตอนที่ 5 (Layout & Navigation Components)**: พัฒนาส่วนหัวและการนำทาง:
  - `src/components/layout/AppHeader.tsx`: หัวเรื่อง โลโก้ ตัวแสดงสถานะพื้นที่จัดเก็บ และปุ่มสลับธีม (Light/Dark)
  - `src/components/layout/TabNavigation.tsx`: แถบนำทาง 4 แท็บ พร้อมตัวบ่งชี้แท็บที่กำลังทำงาน
- [x] **ขั้นตอนที่ 6 (Tab 1: Dashboard View & Custom SVG Charts)**: พัฒนาแท็บภาพรวม:
  - `src/components/dashboard/SummaryCards.tsx`: การ์ดตัวเลขสรุป 3 ช่อง (รายรับ, รายจ่าย, คงเหลือสุทธิ)
  - `src/components/dashboard/TimeFilterBar.tsx`: แถบสลับช่วงเวลา (วันนี้, สัปดาห์นี้, เดือนนี้, ปีนี้, ทั้งหมด, กำหนดเอง)
  - `src/components/dashboard/SpendingDonutChart.tsx`: กราฟวงแหวน SVG พร้อมพิกัดเรขาคณิตและ Legend
  - `src/components/dashboard/IncomeExpenseBarChart.tsx`: กราฟแท่งเปรียบเทียบรายรับ-รายจ่าย
  - `src/components/dashboard/DashboardView.tsx`: คอมโพเนนต์รวมสำหรับแท็บภาพรวม
- [x] **ขั้นตอนที่ 7 (Tab 2: Transactions View & Forms)**: พัฒนาแท็บบันทึกรายการ:
  - `src/components/transactions/TransactionForm.tsx`: ฟอร์มบันทึกรายการรายรับ-รายจ่าย
  - `src/components/transactions/TransactionTable.tsx`: ตารางรายการพร้อมระบบค้นหาและกรอง
  - `src/components/transactions/ConfirmDeleteModal.tsx`: กล่องยืนยันก่อนลบรายการ
  - `src/components/transactions/EditTransactionModal.tsx`: กล่องแก้ไขรายการเดิม
  - `src/components/transactions/TransactionsView.tsx`: คอมโพเนนต์รวมสำหรับแท็บบันทึกรายการ
- [x] **ขั้นตอนที่ 8 (Tab 3: Categories View & Category Guard)**: พัฒนาแท็บหมวดหมู่:
  - `src/components/categories/CategoryList.tsx`: แสดงรายการหมวดหมู่และจำนวนรายการที่ผูกอยู่
  - `src/components/categories/CategoryFormModal.tsx`: ฟอร์มสร้าง/แก้ไขหมวดหมู่พร้อมจานสีและไอคอน
  - `src/components/categories/CategoryDeleteGuardDialog.tsx`: กล่องแจ้งเตือนป้องกันการลบหมวดหมู่ (US-09)
  - `src/components/categories/CategoriesView.tsx`: คอมโพเนนต์รวมสำหรับแท็บหมวดหมู่
- [x] **ขั้นตอนที่ 9 (Tab 4: Export & Settings View)**: พัฒนาแท็บส่งออกและตั้งค่า:
  - `src/components/export/ExcelExportCard.tsx`: การ์ดส่งออกไฟล์ Excel 2 ชีท (.xlsx)
  - `src/components/export/BackupRestoreCard.tsx`: การ์ดส่งออกและกู้คืนไฟล์สำรองข้อมูล JSON (US-12)
  - `src/components/export/StorageStatusCard.tsx`: ตัวแสดงขนาดข้อมูลและการจัดการรีเซ็ตข้อมูล
  - `src/components/export/ExportSettingsView.tsx`: คอมโพเนนต์รวมสำหรับแท็บส่งออก
- [x] **ขั้นตอนที่ 10 (Main Application Page Assembly)**: ประกอบหน้าเว็บหลัก:
  - `src/app/page.tsx`: เชื่อมโยง Provider, Header, Navigation และมุมมองทั้ง 4 แท็บเข้าด้วยกัน พร้อม Client Hydration Guard
- [x] **ขั้นตอนที่ 11 (Verification & Production Build)**: ตรวจสอบความถูกต้อง:
  - รัน `npx tsc --noEmit` เพื่อยืนยัน Type Safety 100%
  - รัน `npm run build` เพื่อยืนยันว่าโปรเจกต์ Build Production ผ่านฉลุย
  - รัน `npm test` เพื่อยืนยันว่าชุดการทดสอบทั้งหมด 30 ข้อ ยังคงผ่าน 100%
- [x] **ขั้นตอนที่ 12 (Documentation Summary)**: สรุปผลการสร้างโค้ดส่วนติดต่อผู้ใช้ใน `aidlc-docs/construction/web-ui/code/code-summary.md`


---

## 3. เกณฑ์ความสำเร็จของแผนงาน (Completion Criteria)
- แผนการสร้างโค้ดนี้เป็นแหล่งอ้างอิงความจริงหนึ่งเดียว (Single Source of Truth)
- ทุกขั้นตอนมีหมายเลขกำกับชัดเจนและมีเช็คบ็อกซ์ `[ ]`
- ได้รับการอนุมัติอย่างชัดแจ้งจากผู้ใช้งานก่อนเริ่มเขียนโค้ด
