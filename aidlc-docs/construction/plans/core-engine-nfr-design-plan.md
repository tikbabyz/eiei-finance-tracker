# แผนการออกแบบสถาปัตยกรรมด้านคุณภาพ (NFR Design Plan) - Unit 1: `core-engine`
# ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker) บน Next.js

---

## 1. วัตถุประสงค์ (Purpose)
ออกแบบสถาปัตยกรรมทางเทคนิค (Technical Architecture), รูปแบบการออกแบบ (Design Patterns), และส่วนประกอบเชิงตรรกะ (Logical Components) ที่ตอบสนองต่อข้อกำหนด NFR สำหรับ **Unit 1: `core-engine`**

---

## 2. ขั้นตอนการดำเนินงาน (Execution Steps)

- [x] **ขั้นตอนที่ 1**: วิเคราะห์ข้อกำหนด NFR และการตัดสินใจเลือกเทคโนโลยีของ Unit 1
- [x] **ขั้นตอนที่ 2**: กำหนดคำถามเพื่อความชัดเจนด้านการออกแบบเชิงเทคนิค (Embedded Questions with `[Answer]:`)
- [x] **ขั้นตอนที่ 3**: รวบรวมคำตอบและยืนยันแนวทางการออกแบบร่วมกับผู้ใช้งาน
- [x] **ขั้นตอนที่ 4**: จัดทำเอกสารรูปแบบการออกแบบด้านคุณภาพ (`nfr-design-patterns.md`)
  - รูปแบบการจัดเก็บและดักจับข้อผิดพลาด (Resilience: Safe Storage & Quota Fallback Pattern)
  - รูปแบบการประมวลผลประสิทธิภาพสูง (Performance: Pure Functional Pipeline & Single-Pass Aggregation)
  - รูปแบบความปลอดภัยของข้อมูล (Security: Sanitization Filter & Strict Schema Boundary Pattern)
  - รูปแบบการทดสอบอิงคุณสมบัติ (Testing: Property-Based Generators & Invariant Verifiers)
- [x] **ขั้นตอนที่ 5**: จัดทำเอกสารส่วนประกอบเชิงตรรกะ (`logical-components.md`)
  - นิยามหน้าที่ ความสัมพันธ์ และการจัดการ State ภายในแต่ละ Service
  - `StorageService` (LocalStorage Abstraction & Quota Wrapper)
  - `TransactionRepository` และ `CategoryRepository` (Data Access Objects)
  - `AnalyticsEngine` (Mathematical & Statistical Core)
  - `ExcelExportService` (Multi-sheet Builder & Style Decorator)
  - `BackupRestoreService` (Atomic Serializer & Validator)
- [x] **ขั้นตอนที่ 6**: นำเสนอผลการออกแบบ NFR Design ตามมาตรฐานเพื่อขออนุมัติก่อนเข้าสู่ขั้นตอน Code Generation

---

## 3. คำถามเพื่อความชัดเจนด้าน NFR Design (Clarification Questions)

### หมวดหมู่ที่ 1: รูปแบบความทนทาน (Resilience Patterns)
1. **การจัดการข้อผิดพลาดเมื่อ LocalStorage เต็ม (Storage Quota Fallback)**:
   - [Answer]: ใช้ Safe Storage Wrapper ครอบทุกการเขียนข้อมูล หากเกิด `QuotaExceededError` ให้คืนค่า `Result<T, StorageError>` เพื่อให้ UI ชั้นบนแจ้งเตือนผู้ใช้และแนะนำการส่งออกข้อมูลสำรองโดยระบบไม่ล่ม

### หมวดหมู่ที่ 2: รูปแบบประสิทธิภาพ (Performance Patterns)
2. **การจัดโครงสร้างการคำนวณ (Calculation Optimization Strategy)**:
   - [Answer]: ออกแบบ `AnalyticsEngine` เป็น Pure Functions ทั้งหมด ไม่ยึดติดกับ React Context ทำให้สามารถทำงานแบบ Stateless และคำนวณซ้ำได้อย่างมีประสิทธิภาพระดับไมโครวินาที

### หมวดหมู่ที่ 3: รูปแบบความปลอดภัย (Security Patterns)
3. **ไปป์ไลน์การทำความสะอาดข้อมูล Excel (Sanitization Filter Pipeline)**:
   - [Answer]: เรียกใช้งาน `sanitizeForExcel` ในระดับเซลล์ทุกครั้งก่อนส่งค่าเข้า `ExcelJS` Worksheet เพื่อรับประกันว่าจะไม่มีข้อความใดหลุดรอดการตรวจสอบ

### หมวดหมู่ที่ 4: ส่วนประกอบเชิงตรรกะและการทดสอบ (Logical Components & Testing)
4. **โครงสร้างชุดทดสอบ Property-Based Testing (PBT Generators)**:
   - [Answer]: สร้าง `transactionArbitrary` และ `categoryArbitrary` ด้วย `fast-check` จำลองชุดข้อมูลธุรกรรมสุ่มที่มีทั้งค่าปกติ ขอบเขตค่าสูงสุด ค่าทศนิยม และอักขระพิเศษ เพื่อพิสูจน์ Invariants 100%
