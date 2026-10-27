# แบบจำลองเอนทิตี (Domain Entities) - Unit 4: `financial-advisor`
# ระบบวางแผนและแนะนำการจัดสรรเงินตามเงินเดือน (Salary Allocation & Financial Advisor)

## 1. SalaryPlan Entity
บันทึกการตั้งค่าฐานเงินเดือนและสูตรที่ผู้ใช้เลือก:

```typescript
export type AllocationPreset = '50_30_20' | '60_20_20' | '40_30_20_10' | 'custom';

export interface SalaryPlanSettings {
  baseSalary: number;                 // ฐานเงินเดือน (บาท) e.g. 30000
  preset: AllocationPreset;           // สูตรที่เลือก
  needsPercentage: number;            // สัดส่วนรายจ่ายจำเป็น (Needs %) e.g. 50
  wantsPercentage: number;            // สัดส่วนรายจ่ายตามใจ (Wants %) e.g. 30
  savingsPercentage: number;          // สัดส่วนเงินออม/ลงทุน (Savings %) e.g. 20
  debtPercentage?: number;            // สัดส่วนหนี้สิน (ถ้ามี ในสูตร 40/30/20/10) e.g. 10
  updatedAt: string;
}
```

## 2. SalaryAllocationResult
ผลลัพธ์การคำนวณเงินแนะนำในแต่ละตะกร้า:

```typescript
export interface BucketAllocation {
  bucketName: 'needs' | 'wants' | 'savings';
  label: string;                      // e.g. "ค่าใช้จ่ายจำเป็น (Needs)"
  percentage: number;                 // e.g. 50
  recommendedAmount: number;          // e.g. 15000 บาท
  description: string;                // คำอธิบายคำแนะนำ
  categorySuggestions: {
    categoryName: string;
    suggestedAmount: number;
  }[];
}

export interface SalaryAdviceSummary {
  salary: number;
  preset: AllocationPreset;
  presetLabel: string;
  totalExpenseBudget: number;         // needs + wants (งบประมาณรายจ่ายที่จะนำไปตั้งค่างบเดือน)
  totalSavingsBudget: number;         // savings (งบเงินออม)
  buckets: BucketAllocation[];
}
```
