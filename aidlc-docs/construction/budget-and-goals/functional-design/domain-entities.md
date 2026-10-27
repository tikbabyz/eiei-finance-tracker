# แบบจำลองเอนทิตีโดเมน (Domain Entities) - Unit 3: `budget-and-goals`
# ระบบแผนงบประมาณและเป้าหมายการเงิน (CPK Budget & Goals)

---

## 1. เอนทิตีงบประมาณประจำเดือน (Monthly Budget Entity)

แทนการตั้งงบประมาณรวมและงบประมาณจำกัดแยกรายหมวดหมู่สำหรับแต่ละเดือน (เช่น `2026-10`):

```typescript
export interface CategoryBudgetLimit {
  categoryId: string;
  limit: number; // งบจำกัด (บาท)
}

export interface MonthlyBudget {
  id: string; // e.g. "budget-2026-10"
  month: string; // รูปแบบ "YYYY-MM" (เช่น "2026-10")
  totalBudget: number; // งบรวมทั้งเดือน (บาท)
  categoryLimits: CategoryBudgetLimit[]; // งบจำกัดรายหมวดหมู่
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
}
```

---

## 2. เอนทิตีเป้าหมายการออมเงิน (Savings Goal Entity)

แทนเป้าหมายการเก็บเงินสำหรับความฝันหรือความต้องการในอนาคต:

```typescript
export interface SavingsGoal {
  id: string; // UUID v4
  name: string; // ชื่อเป้าหมาย เช่น "กองทุนฉุกเฉิน", "เที่ยวญี่ปุ่น"
  targetAmount: number; // ยอดเงินเป้าหมายที่ต้องการออม (บาท)
  currentAmount: number; // ยอดเงินสะสมปัจจุบัน (บาท)
  deadline?: string; // วันที่ตั้งเป้าทำให้สำเร็จ (YYYY-MM-DD)
  color: string; // รหัสสีประจำเป้าหมาย (HEX)
  icon: string; // ไอคอนประจำเป้าหมาย (Lucide name หรือ Emoji)
  notes?: string; // รายละเอียดเพิ่มเติม
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
}
```

---

## 3. สรุปสถานะการใช้งบประมาณ (Budget Utilization Status)

โครงสร้างข้อมูลที่ผ่านการคำนวณเปรียบเทียบกับรายการค่าใช้จ่ายจริงของเดือน:

```typescript
export type BudgetStatusLevel = 'safe' | 'warning' | 'danger';

export interface CategoryBudgetStatus {
  categoryId: string;
  categoryName: string;
  color: string;
  icon: string;
  limit: number;
  spent: number;
  remaining: number;
  percentage: number;
  status: BudgetStatusLevel;
}

export interface MonthlyBudgetSummary {
  month: string;
  totalBudget: number;
  totalSpent: number;
  totalRemaining: number;
  overallPercentage: number;
  overallStatus: BudgetStatusLevel;
  categories: CategoryBudgetStatus[];
}
```
