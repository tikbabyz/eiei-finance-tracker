# แผนการสร้างโค้ด (Code Generation Plan) - Unit 4: `financial-advisor`
# ระบบแนะนำการจัดสรรเงินเดือนและสุขภาพการเงิน (Salary Allocation & Financial Advisor)

---

## 1. ลำดับขั้นตอนการพัฒนาโค้ด (Sequential Generation Steps)

- [x] **ขั้นตอนที่ 1 (Types & Schemas)**:
  - สร้าง `src/types/salaryPlan.ts`: Zod Schema และ Types สำหรับ `SalaryPlanSettings`, `AllocationPreset`, `SalaryAdviceSummary`, `BucketAllocation`
  - อัปเดต `src/constants/storageKeys.ts`: เพิ่มคีย์ `SALARY_SETTINGS`
- [x] **ขั้นตอนที่ 2 (Engine & Repository)**:
  - สร้าง `src/services/analytics/SalaryAdvisorEngine.ts`: ตรรกะการคำนวณ 3 ตะกร้า (50/30/20, 60/20/20, 40/30/20/10, Custom), คำนวณรายรับเฉลี่ย, และสร้างคำแนะนำ
  - สร้าง `src/services/storage/SalaryPlanRepository.ts`: บันทึกและดึงข้อมูลการตั้งค่าฐานเงินเดือนจาก LocalStorage
- [x] **ขั้นตอนที่ 3 (Global State & Actions Integration)**:
  - อัปเดต `src/context/FinanceContext.tsx`:
    - เพิ่ม State: `salaryPlan: SalaryPlanSettings`
    - เพิ่มฟังก์ชัน: `saveSalaryPlan(settings: SalaryPlanSettings)`
    - เพิ่มฟังก์ชัน: `applySalaryAdviceToBudget(month: string, advice: SalaryAdviceSummary)`
    - เพิ่มฟังก์ชัน: `calculateAverageMonthlyIncome(): number`
- [x] **ขั้นตอนที่ 4 (UI Components)**:
  - สร้าง `src/components/budget/SalaryPlannerCard.tsx`: การ์ดแสดงผลการจัดสรรเงินเดือน 3 ตะกร้า (Needs, Wants, Savings) พร้อมตัวเลือกสูตร, ช่องกรอกเงินเดือน, ปุ่มดึงรายรับเฉลี่ย, และปุ่มปรับใช้งบประมาณทันที
  - ติดตั้ง `SalaryPlannerCard` ใน `src/components/budget/BudgetGoalsView.tsx` ด้านบนของหน้า แผน & เป้าหมาย
- [x] **ขั้นตอนที่ 5 (Automated Tests & Quality Verification)**:
  - สร้าง `tests/unit/salaryAdvisor.test.ts`: ทดสอบความถูกต้องของตรรกะการคำนวณ 50/30/20, Custom invariant, และการคำนวณรายรับเฉลี่ย
  - ตรวจสอบ Type Safety ด้วย `npx tsc --noEmit`
  - รันการทดสอบทั้งหมดด้วย `npm test`
  - ตรวจสอบ Production Build ด้วย `npm run build`
- [x] **ขั้นตอนที่ 6 (Documentation Summary & State Audit)**:
  - สรุปผลการพัฒนาใน `aidlc-docs/construction/financial-advisor/code/code-summary.md`
  - อัปเดต `aidlc-docs/aidlc-state.md` และบันทึก `aidlc-docs/audit.md`
