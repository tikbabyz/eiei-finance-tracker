# เอกสารส่วนประกอบเชิงตรรกะของ UI (Logical UI Components)
# Unit 2: `web-ui` - ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker)

เอกสารนี้ระบุรายละเอียดโครงสร้างคอมโพเนนต์ส่วนหน้า (Frontend Logical Components), CSS Architecture, แผนผัง Props, และการจัดการสไตล์ของ Unit 2 (`web-ui`)

---

## 1. สถาปัตยกรรม CSS และดีไซน์ซิสเต็ม (CSS Architecture)

ไฟล์ `src/app/globals.css` ทำหน้าที่เป็นศูนย์กลางของ Design System ทั้งหมด:

```
src/app/globals.css
  |-- CSS Reset & Base Defaults (box-sizing, margin, padding)
  |-- CSS Custom Properties (:root & .dark variables)
  |-- Typography Definitions (Font Family, Clamp Font Sizes)
  |-- Layout & Container Utilities (.app-container, .grid-responsive)
  |-- Glassmorphic Utilities (.glass-card, .glass-header, .glass-modal)
  |-- Button & Interactive States (.btn-primary, .btn-danger, .btn-ghost)
  |-- Form Field Styles (.form-input, .form-select, .form-label)
  |-- Table Styles (.finance-table, .badge-category)
  |-- Micro-animations & Keyframes (scaleIn, fadeIn, slideInRight, pulse)
```

---

## 2. คอมโพเนนต์พื้นฐาน (UI Primitives) - `src/components/ui/`

### 2.1 `Button` (`src/components/ui/Button.tsx`)
- **Props**:
  - `variant`: `'primary' | 'danger' | 'success' | 'outline' | 'ghost'`
  - `size`: `'sm' | 'md' | 'lg'`
  - `isLoading`: `boolean`
  - `icon`: `ReactNode`
  - `data-testid`: `string`
- **การจัดสไตล์**: Micro-interaction lift on hover, ripple on click, smooth background transition

### 2.2 `Card` (`src/components/ui/Card.tsx`)
- **Props**:
  - `title`: `string`
  - `subtitle`: `string`
  - `headerAction`: `ReactNode`
  - `className`: `string`
- **การจัดสไตล์**: Glassmorphism (`backdrop-filter: blur(12px)`), Border บาง 1px, ขอบมน `16px`

### 2.3 `Modal` (`src/components/ui/Modal.tsx`)
- **Props**:
  - `isOpen`: `boolean`
  - `onClose`: `() => void`
  - `title`: `string`
  - `children`: `ReactNode`
- **การจัดสไตล์**: Fixed Overlay ทึบแสง 50% พร้อม Blur, กล่องข้อความ Scale-In ตรงกลางหน้าจอ

### 2.4 `Badge` (`src/components/ui/Badge.tsx`)
- **Props**:
  - `text`: `string`
  - `color`: `string`
  - `iconName`: `string`
- **การจัดสไตล์**: ป้ายกลมมนพร้อมสีพื้นหลังโปร่งแสงและขอบสีประจำหมวดหมู่

---

## 3. คอมโพเนนต์แสดงผลสถิติและชาร์ต (Data Visualization Components)

### 3.1 `SpendingDonutChart` (`src/components/dashboard/SpendingDonutChart.tsx`)
- **หน้าที่**: วาดวงแหวน SVG Donut Chart แบบ Responsive มีจุดกึ่งกลาง (150, 150) รัศมี 80px และรูใน 50px
- **การทำงาน**:
  - วาดส่วนโค้งด้วย `<path>` ตามรหัสสีของหมวดหมู่
  - แสดงยอดรวมตรงกลางวงกลม
  - แสดงแถบ Legend รายการหมวดหมู่และร้อยละด้านข้าง

### 3.2 `IncomeExpenseBarChart` (`src/components/dashboard/IncomeExpenseBarChart.tsx`)
- **หน้าที่**: วาดกราฟแท่งเปรียบเทียบสัดส่วนระหว่างรายรับรวมและรายจ่ายรวม
- **การทำงาน**:
  - แถบสีเขียว (รายรับ) และแถบสีแดง (รายจ่าย) ปรับความกว้างตามสัดส่วนร้อยละ
  - แสดงตัวเลขจำนวนเงินที่ฟอร์แมตแล้วกำกับ

---

## 4. คอมโพเนนต์แบบฟอร์มและการจัดการข้อมูล

### 4.1 `TransactionForm` (`src/components/transactions/TransactionForm.tsx`)
- สวิตช์ปุ่มกดระหว่าง "รายจ่าย" และ "รายรับ"
- ช่องกรอกจำนวนเงินพร้อมไอคอน ฿
- Dropdown เลือกหมวดหมู่ที่ดึงเฉพาะประเภทที่ตรงกัน
- ช่องเลือกวันที่และคำอธิบาย

### 4.2 `CategoryDeleteGuardDialog` (`src/components/categories/CategoryDeleteGuardDialog.tsx`) (US-09)
- หน้าต่างแจ้งเตือนพิเศษเมื่อผู้ใช้พยายามลบหมวดหมู่ที่มีธุรกรรมผูกอยู่
- แสดงชื่อหมวดหมู่และตัวเลขจำนวนรายการที่เชื่อมโยง
- ปุ่มปิดกล่องข้อความเพื่อนำทางผู้ใช้กลับไปจัดการรายการก่อน
