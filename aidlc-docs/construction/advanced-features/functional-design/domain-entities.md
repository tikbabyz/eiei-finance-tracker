# Domain Entities: Unit 5 (`advanced-features`)

## 1. Recurring Transaction Entity (เอนทิตีรายการประจำ)

```typescript
export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface RecurringTransaction {
  id: string; // รหัสอ้างอิงเฉพาะ เช่น rec_123456
  name: string; // ชื่อรายการ เช่น เงินเดือน, ค่าเช่าห้อง, Netflix
  type: 'income' | 'expense'; // ประเภท: รายรับ หรือ รายจ่าย
  amount: number; // จำนวนเงิน (บวก, > 0)
  categoryId: string; // รหัสหมวดหมู่
  frequency: RecurringFrequency; // ความถี่ในการเกิดรายการ
  dayOfMonth?: number; // วันที่ในเดือน (1 - 31) สำหรับ monthly/yearly
  dayOfWeek?: number; // วันในสัปดาห์ (0 = อาทิตย์, 1 = จันทร์, ..., 6 = เสาร์) สำหรับ weekly
  monthOfYear?: number; // เดือนในปี (1 - 12) สำหรับ yearly
  startDate: string; // วันที่เริ่มมีผล (YYYY-MM-DD)
  endDate?: string; // วันที่สิ้นสุด (YYYY-MM-DD) ถ้ามี
  lastProcessedDate?: string; // วันที่ประมวลผลสร้าง Transaction ล่าสุด (YYYY-MM-DD)
  isActive: boolean; // สถานะเปิดใช้งาน หรือ พักชั่วคราว
  createdAt: string; // ISO Timestamp
  updatedAt: string; // ISO Timestamp
}
```

## 2. PWA State & Installation Entity (เอนทิตีสถานะ PWA)

```typescript
export interface PWAState {
  isInstallable: boolean; // รองรับการติดตั้งและได้รับ beforeinstallprompt แล้วหรือไม่
  isInstalled: boolean; // กำลังทำงานในโหมด Standalone หรือติดตั้งแล้วหรือไม่
  isOffline: boolean; // สถานะเครือข่ายออฟไลน์หรือไม่
}
```

## 3. High-Fidelity Sensory Settings Entity (เอนทิตีการตั้งค่าเสียงและมิติ 3D)

```typescript
export interface SensorySettings {
  soundEnabled: boolean; // เปิด/ปิดเสียงสังเคราะห์สังเคราะห์เอฟเฟกต์ (Default: true)
  hapticEnabled: boolean; // เปิด/ปิดการสั่นตอบสนองบนมือถือ (Default: true)
  tiltEnabled: boolean; // เปิด/ปิด 3D Parallax Tilt Effect (Default: true)
}
```
