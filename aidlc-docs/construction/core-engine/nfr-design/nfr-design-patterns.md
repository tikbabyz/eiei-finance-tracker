# เอกสารรูปแบบการออกแบบด้านคุณภาพ (NFR Design Patterns)
# Unit 1: `core-engine` - ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker)

เอกสารนี้ระบุรูปแบบการออกแบบเชิงสถาปัตยกรรม (Design Patterns) ที่นำมาประยุกต์ใช้ใน Unit 1 เพื่อตอบสนองต่อข้อกำหนดด้านความทนทาน, ประสิทธิภาพ, ความปลอดภัย และคุณภาพการทดสอบ

---

## 1. รูปแบบความทนทาน (Resilience Design Patterns)

### 1.1 Safe Storage Wrapper & Result Pattern (US-14)
การเข้าถึง LocalStorage บนเบราว์เซอร์มีความเสี่ยงจากข้อจำกัดโควตาพื้นที่จัดเก็บเต็ม (`QuotaExceededError`) หรือการปิดกั้นจากโหมด Private Browsing

```
[Repository Operation] 
         |
         v
+-------------------------------------------------------+
| Safe Storage Wrapper (try-catch)                      |
|                                                       |
|   try {                                               |
|     localStorage.setItem(key, serializedData);        |
|     return { success: true, data };                   |
|   } catch (err) {                                     |
|     if (isQuotaExceeded(err)) {                       |
|       return { success: false, error: 'QUOTA_FULL' }; |
|     }                                                 |
|     return { success: false, error: 'STORAGE_FAILED'};|
|   }                                                   |
+-------------------------------------------------------+
         |
         v
[ส่งกลับ Result Object โดยไม่มีการ Uncaught Exception หรือแอปพลิเคชัน Crash]
```

- **ประโยชน์**: 
  - ช่วยให้คอมโพเนนต์ UI ใน Unit 2 สามารถแสดง Toast แจ้งเตือนข้อผิดพลาดที่ผู้ใช้เข้าใจได้ทันที
  - ข้อมูลในหน่วยความจำเดิมจะไม่เสียหาย (Non-destructive failure)

### 1.2 Atomic Backup Restoration Pattern (US-12)
เมื่อผู้ใช้นำเข้าไฟล์สำรองข้อมูล JSON ระบบจะใช้รูปแบบ **All-or-Nothing (Atomic)**:
1. ทำการ Parse ข้อความ JSON
2. ส่งข้อมูลเข้าตรวจสอบด้วย `BackupDataSchema` (Zod)
3. ตรวจสอบความสัมพันธ์อ้างอิงระหว่าง `Transaction` และ `Category`
4. **หากมีข้อผิดพลาดแม้แต่จุดเดียว**: ปฏิเสธการนำเข้าทั้งหมด และไม่แตะต้องข้อมูลเดิมใน LocalStorage
5. **หากผ่านการตรวจสอบ 100%**: บันทึกข้อมูลหมวดหมู่และรายการธุรกรรมลงในพื้นที่จัดเก็บพร้อมกัน

---

## 2. รูปแบบประสิทธิภาพ (Performance Design Patterns)

### 2.1 Pure Functional Pipeline Pattern
`AnalyticsEngine` ถูกออกแบบตามหลัก Functional Programming โดยไม่มี Internal Mutable State และไม่มี Side Effects:

```typescript
// Pure Function Signature
export const calculateSummary = (transactions: Transaction[]): FinancialSummary => { ... };
export const calculateCategoryBreakdown = (
  transactions: Transaction[], 
  categories: Category[], 
  type: 'expense' | 'income'
): CategoryBreakdownItem[] => { ... };
```

- **ประโยชน์**:
  - ประสิทธิภาพระดับสูงสุด: ไม่มี Overhead จากการจัดการคลาสหรือ Instance
  - ความสามารถในการทำ Caching / Memoization ใน React Layer (Unit 2) โดยใช้ `useMemo` อย่างมีประสิทธิภาพสูงสุด
  - ทดสอบง่ายและตรงไปตรงมา 100%

### 2.2 Single-Pass Aggregation Pattern
แทนที่จะทำการกรองและวนลูปหลายรอบ (Multi-pass filter/map/reduce) ซึ่งทำให้เกิดการสร้าง Array ชั่วคราวซ้ำซ้อนในหน่วยความจำ:
- ฟังก์ชัน `calculateSummary` ใช้วิธี Single-Pass Loop เพียงรอบเดียว $O(n)$ เพื่อเก็บผลรวม `totalIncome`, `totalExpense`, และจำนวนนับทั้งหมดพร้อมกัน
- รักษาระดับ Latency ต่ำกว่า 5 มิลลิวินาที แม้จะมีรายการธุรกรรมมากกว่า 10,000 รายการ

---

## 3. รูปแบบความมั่นคงปลอดภัย (Security Design Patterns)

### 3.1 Cell-Level Decorator & Interceptor Pattern (Formula Injection Guard - US-13)
เพื่อรับประกันว่าจะไม่มีข้อความอันตรายหลุดรอดไปยังเซลล์ใน Excel:
- สร้างโมดูล `excelSanitizer` ทำหน้าที่เป็น Decorator ฟังก์ชัน:
  ```typescript
  export function sanitizeForExcel(value: unknown): string {
    if (value === null || value === undefined) return '';
    const str = String(value).trim();
    if (str.length === 0) return '';
    
    // ตรวจสอบอักขระสั่งการสูตรอันตราย: =, +, -, @, Tab, Carriage Return
    if (/^[=+\-@\t\r]/.test(str)) {
      return `'${str}`; // เติม Single Quote นำหน้า
    }
    return str;
  }
  ```
- ใน `ExcelExportService`: ทุกการกำหนดค่าให้แก่เซลล์ที่เป็นประเภทข้อความ (Text Cells) เช่น `description` หรือ `categoryName` จะต้องส่งผ่าน `sanitizeForExcel()` เสมอ

### 3.2 Strict Schema Boundary Pattern
- ใช้ Zod ในการบังคับใช้ Safe Boundary ระหว่างข้อมูลภายนอก (User Inputs / Imported JSON) และ Domain Layer
- ใช้ `.strip()` เพื่อกำจัดฟิลด์ที่ไม่ได้ระบุไว้ในสกีมาทิ้ง ป้องกัน Prototype Pollution และ Object Injection

---

## 4. รูปแบบการทดสอบอิงคุณสมบัติ (Property-Based Testing Patterns)

ประยุกต์ใช้โมเดลของ `fast-check` ในการสร้างชุดทดสอบเชิงคุณสมบัติ:

```
+-------------------------------------------------------------+
| fast-check Arbitrary Generators                             |
| - arbitraryTransaction: สุ่ม amount, date, type, desc       |
| - arbitraryFormulaString: สุ่มสตริงขึ้นต้นด้วย =, +, -, @     |
| - arbitraryBackupData: สุ่มชุดข้อมูลธุรกรรมและหมวดหมู่       |
+-------------------------------------------------------------+
                              |
                              v (รันสุ่ม 100 - 1,000 Iterations)
+-------------------------------------------------------------+
| Invariant Verifiers                                         |
| - Invariant 1: TotalIncome - TotalExpense === NetBalance    |
| - Invariant 2: Sum(CategoryAmounts) === TotalExpense        |
| - Property 3: sanitizeForExcel(s) ไม่ขึ้นต้นด้วยสูตร          |
| - Property 4: JSON.parse(JSON.stringify(data)) === data     |
+-------------------------------------------------------------+
```
