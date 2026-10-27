# เอกสารโมเดลตรรกะทางธุรกิจ (Business Logic Model)
# Unit 1: `core-engine` - ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker)

เอกสารนี้ระบุโมเดลการประมวลผลทางธุรกิจ (Business Logic Models), อัลกอริทึมหลัก, ลำดับการทำงาน (Workflows) และการจัดการข้อมูลสำหรับ Unit 1 (`core-engine`)

---

## 1. ภาพรวมสถาปัตยกรรมเชิงตรรกะของ Unit 1 (Logical Architecture)

Unit 1 ทำหน้าที่เป็นแกนกลางทางธุรกิจ (Core Business Engine) ซึ่งประกอบด้วย 4 โมดูลหลักที่ทำงานร่วมกัน:

```
+---------------------------------------------------------------------------------+
|                                UNIT 1: CORE-ENGINE                              |
|                                                                                 |
|  +---------------------+      +---------------------+      +-----------------+  |
|  |  Repositories &     |      |   AnalyticsEngine   |      | ExcelExport     |  |
|  |  Storage Service    | ---> |   (Pure Functions)  | ---> | Service         |  |
|  |  (LocalStorage CRUD)|      |   (Summary/Break)   |      | (2-Sheet .xlsx) |  |
|  +---------------------+      +---------------------+      +-----------------+  |
|             ^                            ^                          ^           |
|             |                            |                          |           |
|  +---------------------+                 |                 +-----------------+  |
|  |  Validation & Zod   | ----------------+                 | excelSanitizer  |  |
|  |  Schemas            |                                   | (Formula Guard) |  |
|  +---------------------+                                   +-----------------+  |
|             |                                                                   |
|             +--------------------------------------------> +-----------------+  |
|                                                            | BackupRestore   |  |
|                                                            | Service (JSON)  |  |
|                                                            +-----------------+  |
+---------------------------------------------------------------------------------+
```

---

## 2. อัลกอริทึมและโมเดลการคำนวณ (Algorithms & Computation Models)

### 2.1 อัลกอริทึมการสรุปยอดเงิน (`AnalyticsEngine.calculateSummary`)
- **อินพุต**: รายการธุรกรรม `transactions: Transaction[]`
- **การประมวลผล**: ใช้ Single-Pass Array Reduction เพื่อประสิทธิภาพ $O(n)$:
  1. กำหนดค่าเริ่มต้น: `totalIncome = 0`, `totalExpense = 0`, `incomeCount = 0`, `expenseCount = 0`
  2. วนลูปประมวลผลแต่ละธุรกรรม:
     - หาก `type === 'income'`: บวก `amount` เข้า `totalIncome` และเพิ่ม `incomeCount`
     - หาก `type === 'expense'`: บวก `amount` เข้า `totalExpense` และเพิ่ม `expenseCount`
  3. คำนวณ `netBalance = totalIncome - totalExpense`
  4. จัดการปัดเศษทศนิยมไม่ให้เกิดปัญหา IEEE 754 Floating Point (เช่น `0.1 + 0.2 = 0.30000000000000004`):
     ```typescript
     const round2 = (val: number) => Math.round((val + Number.EPSILON) * 100) / 100;
     ```
- **เอาต์พุต**: อ็อบเจกต์ `FinancialSummary`

---

### 2.2 อัลกอริทึมการแจกแจงสัดส่วนตามหมวดหมู่ (`AnalyticsEngine.calculateCategoryBreakdown`)
- **อินพุต**: 
  - รายการธุรกรรม `transactions: Transaction[]`
  - รายการหมวดหมู่ทั้งหมด `categories: Category[]`
  - ประเภทที่ต้องการสรุป `targetType: 'expense' | 'income'` (ค่าตั้งต้นคือ `'expense'`)
- **การประมวลผล**:
  1. กรองเฉพาะรายการที่ตรงกับ `targetType`
  2. สร้าง Hash Map รวมยอดเงินตาม `categoryId`
  3. คำนวณยอดรวมของประเภทนั้น (`typeTotal`)
  4. แปลงผลลัพธ์เป็น Array ของ `CategoryBreakdownItem`:
     - สำหรับแต่ละหมวดหมู่: `percentage = typeTotal > 0 ? (categoryTotal / typeTotal) * 100 : 0`
     - นำชื่อ สี และไอคอนจาก `Category` มาผูก
  5. เรียงลำดับจากหมวดหมู่ที่มียอดเงินสูงสุดลงมา (Descending Order)
- **เอาต์พุต**: รายการ `CategoryBreakdownItem[]`

---

### 2.3 อัลกอริทึมการกรองช่วงเวลา (`AnalyticsEngine.filterTransactions`)
- **อินพุต**: รายการธุรกรรม `transactions: Transaction[]` และตัวกรอง `filter: TransactionFilter`
- **การประมวลผล**:
  1. คำนวณช่วงวันที่ `[startDate, endDate]` ตามค่า `filter.period`:
     - `'today'`: วันที่ปัจจุบัน
     - `'this_week'`: วันจันทร์ถึงวันอาทิตย์ของสัปดาห์ปัจจุบัน
     - `'this_month'`: วันที่ 1 ถึงวันสุดท้ายของเดือนปัจจุบัน
     - `'this_year'`: 1 ม.ค. ถึง 31 ธ.ค. ของปีปัจจุบัน
     - `'custom'`: ใช้วันที่ที่ผู้ใช้กำหนด
  2. กรองรายการที่ `t.date >= startDate && t.date <= endDate`
  3. กรองประเภทธุรกรรม (`income` หรือ `expense` หากระบุ)
  4. กรองหมวดหมู่ (`categoryId` หากระบุ)
  5. ค้นหาข้อความ (Case-insensitive substring search ใน `description` หรือชื่อหมวดหมู่)
- **เอาต์พุต**: รายการธุรกรรมที่ตรงเงื่อนไข เรียงตามวันที่ล่าสุดก่อน (`date` Descending)

---

## 3. กระบวนการสร้างและจัดรูปแบบไฟล์ Excel 2 ชีท (`ExcelExportService`)

กระบวนการสร้างไฟล์ `.xlsx` โดยใช้ไลบรารี `exceljs` เพื่อการดาวน์โหลดบนเบราว์เซอร์:

```
[ข้อมูลที่ผ่านการกรอง]
        |
        v
+--------------------------------------------------------------+
| สร้าง Workbook (exceljs)                                      |
+--------------------------------------------------------------+
        |
        +---> [สร้าง Sheet 1: "ภาพรวมและรายรับ" (Overview & Income)]
        |     - แถวที่ 1: หัวเรื่องรายงาน (CPK Income & Expense Tracker)
        |     - แถวที่ 2-5: การ์ดสรุปยอดการเงิน (รายรับรวม, รายจ่ายรวม, ยอดคงเหลือสุทธิ)
        |     - แถวที่ 7: หัวตารางรายรับ (ลำดับ, วันที่, หมวดหมู่, รายละเอียด, จำนวนเงิน)
        |     - แถวที่ 8..N: ข้อมูลรายรับ (ผ่าน excelSanitizer)
        |     - แถว N+1: สรุปยอดรวมรายรับทั้งหมด (SUM) พร้อมใส่สีเน้น
        |
        +---> [สร้าง Sheet 2: "รายการรายจ่าย" (Expenses)]
              - แถวที่ 1-5: ตารางสรุปยอดแยกตามหมวดหมู่รายจ่าย (Category Breakdown)
              - แถวที่ 7: หัวตารางรายจ่าย (ลำดับ, วันที่, หมวดหมู่, รายละเอียด, จำนวนเงิน)
              - แถวที่ 8..M: ข้อมูลรายจ่าย (ผ่าน excelSanitizer)
              - แถว M+1: สรุปยอดรวมรายจ่ายทั้งหมด (SUM) พร้อมใส่สีเน้น
        |
        v
+--------------------------------------------------------------+
| บันทึกสไตล์ (Styles):                                         |
| - Header Fill: สีน้ำเงิน/เขียวสวยงาม (Theme Palette)            |
| - Font: Segoe UI / Tahoma ขนาดอ่านง่าย ตัวหนาสำหรับส่วนหัว       |
| - Number Format: สกุลเงิน "#,##0.00" สำหรับจำนวนเงิน          |
| - Border: เส้นขอบเซลล์รอบตาราง (Thin Gray Borders)            |
| - Column Auto-Fit: ปรับความกว้างคอลัมน์อัตโนมัติตามเนื้อหา      |
+--------------------------------------------------------------+
        |
        v
+--------------------------------------------------------------+
| แปลงเป็น Blob และสั่งเบราว์เซอร์ดาวน์โหลดไฟล์                     |
| ชื่อไฟล์: "CPK_Expense_Tracker_[วันที่ส่งออก].xlsx"             |
+--------------------------------------------------------------+
```

---

## 4. ตรรกะการป้องกัน Excel Formula Injection (`excelSanitizer`)

### 4.1 อัลกอริทึมการกรองสูตร (`sanitizeForExcel`)
```typescript
const DANGEROUS_PREFIXES = ['=', '+', '-', '@', '\t', '\r', '\n'];

export function sanitizeForExcel(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  const strValue = String(value).trim();
  if (strValue.length === 0) {
    return '';
  }

  // ตรวจสอบว่าขึ้นต้นด้วยอักขระสั่งการสูตรหรือไม่
  const firstChar = strValue.charAt(0);
  if (DANGEROUS_PREFIXES.includes(firstChar)) {
    // เติม Single Quote นำหน้า เพื่อให้ Excel ถือเป็นสตริงข้อความธรรมดา
    return `'${strValue}`;
  }

  return strValue;
}
```

---

## 5. ตรรกะการตรวจสอบและกู้คืนข้อมูล (`BackupRestoreService`)

```
[ผู้ใช้อัปโหลดไฟล์ .json]
        |
        v
+--------------------------------------------------------------+
| อ่านข้อความ JSON และแปลงด้วย JSON.parse()                     |
+--------------------------------------------------------------+
        |
        v (ตรวจสอบโครงสร้าง)
+--------------------------------------------------------------+
| ตรวจสอบความถูกต้องด้วย Zod Schema (BackupDataSchema)         |
| - ตรวจสอบว่ามี version, transactions, categories              |
| - ตรวจสอบว่าแต่ละ transaction มี id, amount > 0, date ถูกต้อง |
| - ตรวจสอบว่าแต่ละ category มี id, name, type ถูกต้อง           |
+--------------------------------------------------------------+
        |
        +-- (ไม่ผ่าน) --> ส่งกลับข้อผิดพลาด "รูปแบบไฟล์สำรองไม่ถูกต้อง" (Atomic Abort)
        |
        +-- (ผ่าน) ----> บันทึกลง LocalStorage และ Refresh State
```

---

## 6. ข้อกำหนดการทดสอบแบบอิงคุณสมบัติ (Property-Based Testing Properties)

Unit 1 จะต้องผ่านการทดสอบด้วย `fast-check` ใน 4 คุณสมบัติหลัก:

1. **Property 1 (Net Balance Invariant)**:
   สำหรับชุดข้อมูลสุ่มใดๆ:
   $$\text{calculateSummary}(\text{randomTransactions}).\text{netBalance} \equiv \text{totalIncome} - \text{totalExpense}$$

2. **Property 2 (Category Sum Invariant)**:
   สำหรับชุดข้อมูลสุ่มใดๆ:
   $$\sum \text{calculateCategoryBreakdown}(\text{randomTransactions}).\text{totalAmount} \equiv \text{totalExpense}$$

3. **Property 3 (Sanitization Safety Property)**:
   สำหรับสตริงสุ่มใดๆ `s`:
   `firstChar(sanitizeForExcel(s))` ต้องไม่อยู่ใน `['=', '+', '-', '@']`

4. **Property 4 (Round-Trip Backup Identity)**:
   สำหรับข้อมูล `data = { transactions, categories }` ใดๆ:
   $$\text{restoreFromBackup}(\text{exportToBackup}(data)) \equiv data$$
