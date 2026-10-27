# แผนการสร้างโค้ด (Code Generation Plan) - Unit 3: `budget-and-goals`
# ระบบแผนงบประมาณและเป้าหมายการเงิน (Budgeting & Financial Goals)

---

## 1. ลำดับขั้นตอนการพัฒนาโค้ด (Sequential Generation Steps)

- [x] **ขั้นตอนที่ 1 (Types & Schema Definitions)**:
  - สร้าง `src/types/budget.ts`: Zod Schemas และ TypeScript Types สำหรับ `MonthlyBudget` และ `CategoryBudgetLimit`
  - สร้าง `src/types/savingsGoal.ts`: Zod Schemas และ TypeScript Types สำหรับ `SavingsGoal`
  - อัปเดต `src/types/storage.ts`: เพิ่ม `'budget'` ลงใน `TabType`
  - อัปเดต `src/types/backup.ts`: เพิ่มฟิลด์ `budgets` และ `savingsGoals` แบบ optional
- [x] **ขั้นตอนที่ 2 (Storage Keys & Repositories)**:
  - อัปเดต `src/constants/storageKeys.ts`: เพิ่มคีย์ `BUDGETS` และ `SAVINGS_GOALS`
  - สร้าง `src/services/storage/BudgetRepository.ts`: CRUD และการคำนวณงบประมาณ
  - สร้าง `src/services/storage/SavingsGoalRepository.ts`: CRUD และฟังก์ชันฝาก/ถอนเงินออม
- [x] **ขั้นตอนที่ 3 (Backup & Restore Service Integration)**:
  - อัปเดต `src/services/backup/BackupRestoreService.ts`: รองรับการส่งออกและกู้คืนข้อมูลงบประมาณและเป้าหมายการออม
- [x] **ขั้นตอนที่ 4 (Global State & Context Updates)**:
  - อัปเดต `src/context/FinanceContext.tsx`: เพิ่ม State, Memoized Budget Summary, และฟังก์ชัน Action สำหรับงบประมาณและเป้าหมายการออม
- [x] **ขั้นตอนที่ 5 (Budget UI Components)**:
  - สร้าง `src/components/budget/BudgetMiniWidget.tsx`: การ์ดสรุปย่อความคืบหน้าของงบประมาณเดือนปัจจุบันในหน้า Dashboard
  - สร้าง `src/components/budget/BudgetOverviewCard.tsx`: แถบเกจวัดงบรวมและเกจวัดงบจำกัดรายหมวดหมู่พร้อมรหัสสีแจ้งเตือน (เขียว/ส้ม/แดง)
  - สร้าง `src/components/budget/BudgetSettingModal.tsx`: หน้าต่างตั้งงบประมาณรวมประจำเดือนและงบรายหมวดหมู่
- [x] **ขั้นตอนที่ 6 (Savings Goals UI Components)**:
  - สร้าง `src/components/budget/SavingsGoalCard.tsx`: การ์ดแสดงเป้าหมายการออมเงินพร้อม Progress Bar
  - สร้าง `src/components/budget/SavingsGoalModal.tsx`: หน้าต่างสร้างและแก้ไขเป้าหมายการออมเงิน
  - สร้าง `src/components/budget/SavingsDepositModal.tsx`: หน้าต่างฝากเงินออมหรือถอนเงินออกจากเป้าหมาย
- [x] **ขั้นตอนที่ 7 (Tab 5 Assembly & Navigation Integration)**:
  - สร้าง `src/components/budget/BudgetGoalsView.tsx`: คอมโพเนนต์รวมสำหรับแท็บที่ 5
  - ปรับปรุง `src/components/layout/TabNavigation.tsx`: เพิ่มแท็บ "🎯 แผน & เป้าหมาย"
  - ปรับปรุง `src/components/dashboard/DashboardView.tsx`: เชื่อมโยง `BudgetMiniWidget`
  - ปรับปรุง `src/app/page.tsx`: รองรับการแสดงผลแท็บ `budget`
- [x] **ขั้นตอนที่ 8 (Automated Tests & Quality Verification)**:
  - สร้าง `tests/unit/budgetAndGoals.test.ts`: ทดสอบความถูกต้องของ Business Rules และ Invariants
  - ตรวจสอบ Type Safety ด้วย `npx tsc --noEmit`
  - รันการทดสอบทั้งหมดด้วย `npm test`
  - ตรวจสอบ Production Build ด้วย `npm run build`
- [x] **ขั้นตอนที่ 9 (Documentation Summary)**:
  - สรุปผลการพัฒนาใน `aidlc-docs/construction/budget-and-goals/code/code-summary.md`
