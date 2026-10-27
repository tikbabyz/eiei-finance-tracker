# เอกสารนิยามเอนทิตีส่วนติดต่อผู้ใช้ (Frontend UI Entities)
# Unit 2: `web-ui` - ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker)

เอกสารนี้ระบุโครงสร้างข้อมูลและชนิดข้อมูลเฉพาะสำหรับชั้นการแสดงผล (Presentation Layer Types) ใน Unit 2 (`web-ui`)

---

## 1. ชนิดข้อมูลการนำทางและธีม (Navigation & Theme Types)

### 1.1 แท็บการทำงาน (TabType)
```typescript
export type TabType = 'dashboard' | 'transactions' | 'categories' | 'export';

export interface TabConfig {
  id: TabType;
  label: string;
  icon: string;
  description: string;
}
```

### 1.2 โหมดการแสดงผลสี (ThemeMode)
```typescript
export type ThemeMode = 'light' | 'dark';
```

---

## 2. ชนิดข้อมูลระบบแจ้งเตือน (Toast Notification Entities)

### 2.1 โครงสร้างข้อความแจ้งเตือน (ToastMessage)
```typescript
export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  message: string;
  type: ToastType;
  createdAt: number;
  duration?: number; // มิลลิวินาที (Default: 3500ms)
}
```

---

## 3. ชนิดข้อมูลกล่องข้อความและโมดัล (Modal & Dialog States)

### 3.1 การควบคุมสถานะการเปิด/ปิดกล่องโต้ตอบ
```typescript
export interface DeleteTransactionModalState {
  isOpen: boolean;
  transaction: Transaction | null;
}

export interface CategoryFormModalState {
  isOpen: boolean;
  category: Category | null; // null = โหมดสร้างใหม่, มีข้อมูล = โหมดแก้ไข
}

export interface CategoryGuardDialogState {
  isOpen: boolean;
  categoryName: string;
  linkedCount: number;
}
```

---

## 4. ชนิดข้อมูลการแสดงผลกราฟิก (Visualization Data Types)

### 4.1 ข้อมูลส่วนโค้งของ SVG Donut Chart (DonutSlice)
```typescript
export interface DonutSlice {
  categoryId: string;
  categoryName: string;
  color: string;
  percentage: number;
  totalAmount: number;
  pathData: string; // SVG path "M ... A ... Z"
  startAngle: number;
  endAngle: number;
}
```
