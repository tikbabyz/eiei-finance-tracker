# เอกสารนิยามเอนทิตีโดเมน (Domain Entities Definition)
# Unit 1: `core-engine` - ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker)

เอกสารนี้ระบุรายละเอียดโครงสร้างข้อมูลโดเมน (Domain Entities), ชนิดข้อมูล (Data Types) และข้อกำหนดของ Schema สำหรับ Unit 1 (`core-engine`)

---

## 1. เอนทิตีหลัก (Core Domain Entities)

### 1.1 รายการธุรกรรมการเงิน (Transaction)
เป็นเอนทิตีแทนรายการบันทึกรายรับหรือรายจ่ายแต่ละรายการที่ผู้ใช้บันทึกในระบบ

| ฟิลด์ (Field) | ชนิดข้อมูล (Type) | จำเป็น (Required) | คำอธิบายและข้อจำกัด |
|---|---|:---:|---|
| `id` | `string` | ใช่ | ตัวระบุเอกลักษณ์เฉพาะ (UUID v4) |
| `type` | `'income' \| 'expense'` | ใช่ | ประเภทธุรกรรม: `'income'` (รายรับ) หรือ `'expense'` (รายจ่าย) |
| `amount` | `number` | ใช่ | จำนวนเงินในหน่วยบาท ต้องเป็นค่าบวก (`> 0`) ทศนิยมไม่เกิน 2 ตำแหน่ง |
| `date` | `string` | ใช่ | วันที่ทำรายการ รูปแบบ ISO Date `YYYY-MM-DD` |
| `categoryId` | `string` | ใช่ | รหัสอ้างอิงหมวดหมู่ (`Category.id`) สอดคล้องกับประเภทธุรกรรม |
| `description` | `string` | ไม่ใช่ | บันทึกช่วยจำ/รายละเอียดเพิ่มเติม ความยาวไม่เกิน 255 ตัวอักษร (ค่าเริ่มต้นเป็นค่าว่าง `""`) |
| `createdAt` | `string` | ใช่ | วันเวลาที่สร้างข้อมูล รูปแบบ ISO 8601 Timestamp |
| `updatedAt` | `string` | ใช่ | วันเวลาที่แก้ไขข้อมูลล่าสุด รูปแบบ ISO 8601 Timestamp |

```typescript
export interface Transaction {
  id: string;
  type: 'income' | 'expense';
  amount: number;
  date: string; // YYYY-MM-DD
  categoryId: string;
  description?: string;
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
}
```

---

### 1.2 หมวดหมู่ธุรกรรม (Category)
เป็นเอนทิตีแทนกลุ่มประเภทของรายรับและรายจ่าย

| ฟิลด์ (Field) | ชนิดข้อมูล (Type) | จำเป็น (Required) | คำอธิบายและข้อจำกัด |
|---|---|:---:|---|
| `id` | `string` | ใช่ | ตัวระบุหมวดหมู่ (UUID สำหรับผู้ใช้สร้าง หรือ ID เฉพาะสำหรับระบบ เช่น `cat-salary`) |
| `name` | `string` | ใช่ | ชื่อหมวดหมู่ ความยาว 1-50 ตัวอักษร ไม่ซ้ำกันในประเภทเดียวกัน |
| `type` | `'income' \| 'expense'` | ใช่ | สังกัดประเภท: `'income'` หรือ `'expense'` |
| `color` | `string` | ใช่ | รหัสสีประจำหมวดหมู่สำหรับแสดงบนชาร์ตและ UI (เช่น `#10B981`, `#EF4444`) |
| `icon` | `string` | ใช่ | รหัสไอคอนสำหรับแสดงผล (เช่น `Wallet`, `Briefcase`, `Utensils`, `Car`, `Home`) |
| `isSystem` | `boolean` | ใช่ | ระบุว่าเป็นหมวดหมู่ตั้งต้นของระบบ (`true`) หรือผู้ใช้สร้างเอง (`false`) |
| `createdAt` | `string` | ใช่ | วันเวลาที่สร้างข้อมูล รูปแบบ ISO 8601 Timestamp |

```typescript
export interface Category {
  id: string;
  name: string;
  type: 'income' | 'expense';
  color: string;
  icon: string;
  isSystem: boolean;
  createdAt: string;
}
```

---

## 2. เอนทิตีสำหรับการคำนวณและการสรุปผล (Analytics & Aggregation Entities)

### 2.1 สรุปภาพรวมทางการเงิน (FinancialSummary)
ผลลัพธ์การประมวลผลยอดเงินรวมสำหรับช่วงเวลาที่เลือก

```typescript
export interface FinancialSummary {
  totalIncome: number;      // ยอดรวมรายรับทั้งหมด (บาท)
  totalExpense: number;     // ยอดรวมรายจ่ายทั้งหมด (บาท)
  netBalance: number;       // ยอดเงินคงเหลือสุทธิ (totalIncome - totalExpense)
  transactionCount: number; // จำนวนรายการทั้งหมด
  incomeCount: number;      // จำนวนรายการรายรับ
  expenseCount: number;     // จำนวนรายการรายจ่าย
}
```

### 2.2 สัดส่วนตามหมวดหมู่ (CategoryBreakdownItem)
ผลลัพธ์การรวมยอดค่าใช้จ่ายหรือรายรับแยกตามหมวดหมู่ สำหรับนำไปแสดงบนชาร์ตวงกลม (Donut Chart) และตารางใน Excel

```typescript
export interface CategoryBreakdownItem {
  categoryId: string;
  categoryName: string;
  categoryType: 'income' | 'expense';
  color: string;
  icon: string;
  totalAmount: number;      // ยอดเงินรวมของหมวดหมู่นี้
  percentage: number;       // ร้อยละเมื่อเทียบกับยอดรวม (0.00 - 100.00%)
  transactionCount: number; // จำนวนรายการที่อยู่ในหมวดหมู่นี้
}
```

---

## 3. ตัวกรองและการค้นหา (Filter & Query Entities)

### 3.1 ตัวกรองช่วงเวลาและเงื่อนไข (TransactionFilter)
ข้อกำหนดสำหรับกรองข้อมูลรายการธุรกรรม

```typescript
export type TimeFilterPeriod = 'all' | 'today' | 'this_week' | 'this_month' | 'this_year' | 'custom';

export interface TransactionFilter {
  period: TimeFilterPeriod;
  startDate?: string;       // YYYY-MM-DD สำหรับกรณี custom
  endDate?: string;         // YYYY-MM-DD สำหรับกรณี custom
  type?: 'all' | 'income' | 'expense';
  categoryId?: string;      // กรองเฉพาะหมวดหมู่ที่ระบุ
  searchQuery?: string;     // ค้นหาข้อความใน description หรือชื่อหมวดหมู่
}
```

---

## 4. โครงสร้างข้อมูลสำรองและกู้คืน (Backup & Export Entities)

### 4.1 สกีมาไฟล์สำรองข้อมูล (BackupData)
โครงสร้างไฟล์ `.json` ที่ใช้ส่งออกและนำเข้าเพื่อกู้คืนข้อมูล

```typescript
export interface BackupData {
  version: number;          // หมายเลขเวอร์ชันสกีมา (ปัจจุบัน: 1)
  appName: string;          // "CPK Income & Expense Tracker"
  exportedAt: string;       // ISO 8601 Timestamp
  transactions: Transaction[];
  categories: Category[];
}
```

### 4.2 ข้อมูลการสร้างรายงาน Excel (ExcelExportPayload)
ข้อมูลที่ส่งให้ `ExcelExportService` เพื่อสร้าง Workbook

```typescript
export interface ExcelExportPayload {
  summary: FinancialSummary;
  incomeTransactions: (Transaction & { categoryName: string })[];
  expenseTransactions: (Transaction & { categoryName: string })[];
  categoryBreakdown: CategoryBreakdownItem[];
  filterInfo: {
    periodLabel: string;
    dateRangeLabel: string;
    generatedAt: string;
  };
}
```
