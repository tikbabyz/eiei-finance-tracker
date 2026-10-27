# แผนข้อกำหนดด้านคุณสมบัติที่ไม่ใช่เชิงฟังก์ชัน (NFR Requirements Plan) - Unit 1: `core-engine`
# ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker) บน Next.js

---

## 1. วัตถุประสงค์ (Purpose)
ประเมินและกำหนดข้อกำหนดด้านคุณภาพ (Non-Functional Requirements: NFR), สถาปัตยกรรมความปลอดภัย (Security), ความทนทาน (Resiliency), ประสิทธิภาพ (Performance), ความสามารถในการขยายขนาด (Scalability), และการตัดสินใจเลือกเทคโนโลยี (Tech Stack Decisions) สำหรับ **Unit 1: `core-engine`**

---

## 2. ขั้นตอนการดำเนินงาน (Execution Steps)

- [x] **ขั้นตอนที่ 1**: วิเคราะห์การออกแบบเชิงฟังก์ชัน (Functional Design) ของ Unit 1
- [x] **ขั้นตอนที่ 2**: กำหนดคำถามเพื่อความชัดเจนด้าน NFR (Embedded Questions with `[Answer]:`)
- [x] **ขั้นตอนที่ 3**: รวบรวมคำตอบและยืนยันข้อกำหนดร่วมกับผู้ใช้งาน
- [x] **ขั้นตอนที่ 4**: จัดทำเอกสารข้อกำหนด NFR (`nfr-requirements.md`)
  - ประสิทธิภาพ (Performance) & ความจุข้อมูล (Scalability) ใน LocalStorage
  - ความมั่นคงปลอดภัย (Security Baseline & Formula Injection Protection)
  - ความทนทานและการกู้คืนข้อมูล (Resiliency Baseline, RPO/RTO & Quota Handling)
  - การทดสอบความถูกต้องขั้นสูง (Property-Based Testing Standards)
- [x] **ขั้นตอนที่ 5**: จัดทำเอกสารการตัดสินใจเลือกเทคโนโลยี (`tech-stack-decisions.md`)
  - ไลบรารีการสร้างสเปรดชีต: `exceljs`
  - ไลบรารีการตรวจสอบสกีมา: `zod`
  - ไลบรารีการทดสอบคุณสมบัติ: `fast-check`
  - เครื่องมือทดสอบยูนิตเทสต์: `vitest`
  - โหมดการคอมไพล์: TypeScript Strict Mode
- [x] **ขั้นตอนที่ 6**: นำเสนอผลการประเมิน NFR Requirements ตามมาตรฐานเพื่อขออนุมัติก่อนเข้าสู่ขั้นตอน NFR Design

---

## 3. คำถามเพื่อความชัดเจนด้าน NFR (Clarification Questions)

### หมวดหมู่ที่ 1: ประสิทธิภาพและความจุข้อมูล (Performance & Scalability)
1. **ขีดจำกัดปริมาณข้อมูลรายการธุรกรรม (Transaction Data Volume)**:
   - เนื่องจากระบบทำงานบน LocalStorage ของเบราว์เซอร์ (โควตาประมาณ 5-10 MB):
   - [Answer]: รองรับรายการธุรกรรมสูงสุดอย่างน้อย 5,000 - 10,000 รายการอย่างลื่นไหล (ขนาดข้อมูล JSON ประมาณ 1 - 2 MB ไม่เกินโควตาของเบราว์เซอร์)

2. **เกณฑ์ประสิทธิภาพการประมวลผล (Performance Benchmarks)**:
   - [Answer]: 
     - การคำนวณยอดสรุปภาพรวมและสัดส่วนหมวดหมู่ (`AnalyticsEngine`): ต้องใช้เวลาน้อยกว่า 10 มิลลิวินาที (ms) สำหรับ 5,000 รายการ
     - การสร้างไฟล์และดาวน์โหลด Excel 2 ชีท (`ExcelExportService`): ต้องใช้เวลาน้อยกว่า 1 วินาที สำหรับ 5,000 รายการ

### หมวดหมู่ที่ 2: ความมั่นคงปลอดภัย (Security Baseline)
3. **การป้องกัน CSV / Excel Formula Injection (US-13)**:
   - [Answer]: ตรวจสอบทุกสตริงที่ส่งออกสู่ Excel และเติมเครื่องหมาย `'` นำหน้าทันทีหากขึ้นต้นด้วย `=`, `+`, `-`, `@`, `\t`, `\r` พร้อมยืนยันด้วย Property-Based Testing

4. **การตรวจสอบความถูกต้องของข้อมูล (Input Sanitization & Validation)**:
   - [Answer]: ใช้ Zod Schemas ตรวจสอบข้อมูลขาเข้าทุกชนิดทั้งใน Repository และ Backup Import โดยไม่อนุญาตให้มีฟิลด์แปลกปลอม (Strict Object Parsing)

### หมวดหมู่ที่ 3: ความทนทานและการทำงานแบบออฟไลน์ (Resiliency & Offline Availability)
5. **ความพร้อมใช้งานเมื่อไม่มีอินเทอร์เน็ต (Offline Availability)**:
   - [Answer]: ทำงานแบบ Client-Side 100% สามารถบันทึก แก้ไข คำนวณ และดาวน์โหลด Excel ได้สมบูรณ์แม้ไม่มีการเชื่อมต่ออินเทอร์เน็ต

6. **การจัดการข้อผิดพลาดพื้นที่เต็ม (Quota Exceeded Error Handling)**:
   - [Answer]: ดักจับ `QuotaExceededError` ส่งผลลัพธ์เป็นข้อผิดพลาดที่ชัดเจน พร้อมป้องกันไม่ให้ข้อมูลในเครื่องเสียหาย (Rollback Transaction)
