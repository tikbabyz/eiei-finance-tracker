# เอกสารข้อกำหนดคุณภาพที่ไม่ใช่เชิงฟังก์ชัน (NFR Requirements)
# Unit 1: `core-engine` - ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker)

เอกสารนี้ระบุข้อกำหนดด้านคุณภาพที่ไม่ใช่เชิงฟังก์ชัน (Non-Functional Requirements: NFR) สำหรับ Unit 1 (`core-engine`) ครอบคลุมด้านประสิทธิภาพ, ความปลอดภัย, ความทนทาน, และการทดสอบ

---

## 1. ข้อกำหนดด้านประสิทธิภาพและความจุ (Performance & Scalability)

| รหัส NFR | มิติคุณภาพ | ข้อกำหนดและเกณฑ์วัด (Criteria & Benchmark) | กลไกเชิงเทคนิค (Mechanism) |
|---|---|---|---|
| **NFR-PERF-01** | ความเร็วในการคำนวณ | `AnalyticsEngine.calculateSummary` ต้องใช้เวลาประมวลผล **น้อยกว่า 10 มิลลิวินาที (ms)** สำหรับข้อมูล 5,000 รายการ | ใช้อัลกอริทึม Single-Pass Reduction $O(n)$ ที่ไม่มี Nested Loops หรือการเรียกซ้ำซ้อน |
| **NFR-PERF-02** | ความเร็วสร้าง Excel | `ExcelExportService` ต้องสร้างไฟล์ `.xlsx` 2 ชีท พร้อมสไตล์และดาวน์โหลดได้ภายใน **1,000 มิลลิวินาที (1 วินาที)** สำหรับข้อมูล 5,000 รายการ | สร้างข้อมูลในหน่วยความจำแบบ In-Memory Buffer โดยใช้ `exceljs` และสตรีมลง Blob |
| **NFR-PERF-03** | ความจุข้อมูล (Capacity) | รองรับปริมาณรายการธุรกรรมอย่างน้อย **5,000 ถึง 10,000 รายการ** ภายในพื้นที่ LocalStorage ของเบราว์เซอร์ | ขนาด JSON สำหรับ 10,000 รายการอยู่ที่ประมาณ 1.5 - 2.0 MB ซึ่งอยู่ต่ำกว่าเพดานโควตาเบราว์เซอร์มาตรฐาน (5 - 10 MB) |
| **NFR-PERF-04** | การใช้หน่วยความจำ | การประมวลผลข้อมูลในหน่วยความจำ (RAM Footprint) ต้องไม่เกิน **50 MB** ระหว่างการคำนวณหรือการส่งออก Excel | ใช้ Pure Functions ที่คืนค่า Garbage Collection ได้รวดเร็ว หลีกเลี่ยง Memory Leaks |

---

## 2. ข้อกำหนดด้านความมั่นคงปลอดภัย (Security Baseline)

| รหัส NFR | มิติคุณภาพ | ข้อกำหนดและเกณฑ์วัด (Criteria & Benchmark) | กลไกเชิงเทคนิค (Mechanism) |
|---|---|---|---|
| **NFR-SEC-01** | ป้องกัน Formula Injection | ทุกข้อความสตริงที่ส่งออกไปยังไฟล์ Excel จะต้องถูกตรวจกรองและกำจัดความเสี่ยงต่อการแทรกคำสั่งสูตรคำนวณอันตราย (Formula Injection Protection) 100% | อัลกอริทึม `excelSanitizer` ตรวจสอบอักขระตัวแรก หากพบ `=`, `+`, `-`, `@`, `\t`, `\r` จะเติม `'` (Single Quote) นำหน้าทันที |
| **NFR-SEC-02** | การตรวจสอบความถูกต้องสกีมา | ข้อมูลนำเข้าทั้งหมด (ทั้งจากแบบฟอร์มและการนำเข้าไฟล์สำรอง JSON) ต้องผ่านการตรวจสอบ Runtime Validation อย่างเข้มงวด | ใช้ `zod` สกีมากำหนดชนิดข้อมูล ค่าบวก ความยาวข้อความ และตัดฟิลด์ที่ไม่พึงประสงค์ทิ้ง (`strip` unrecognized keys) |
| **NFR-SEC-03** | การจำกัดความยาวสตริง | ป้องกันปัญหา Denial of Service ผ่านหน่วยความจำหรือ UI Glitch จากข้อความขนาดยาวผิดปกติ | กำหนดข้อจำกัด: คำอธิบายไม่เกิน 255 ตัวอักษร, ชื่อหมวดหมู่ไม่เกิน 50 ตัวอักษร |

---

## 3. ข้อกำหนดด้านความทนทานและความพร้อมใช้งาน (Resiliency Baseline)

| รหัส NFR | มิติคุณภาพ | ข้อกำหนดและเกณฑ์วัด (Criteria & Benchmark) | กลไกเชิงเทคนิค (Mechanism) |
|---|---|---|---|
| **NFR-RES-01** | ความพร้อมใช้งานออฟไลน์ | ระบบสามารถเปิดใช้งาน บันทึก แก้ไข ดูสรุป และส่งออกไฟล์ Excel ได้สมบูรณ์แม้ไม่มีการเชื่อมต่อเครือข่ายอินเทอร์เน็ต (100% Client-Side Operation) | ไม่มี Dependency กับ External Backend Server หรือ Cloud API ใดๆ |
| **NFR-RES-02** | การจัดการโควตาจัดเก็บเต็ม | เมื่อเกิดสถานะ `QuotaExceededError` บนเบราว์เซอร์ ระบบต้องไม่หยุดทำงาน (No Crash) และต้องรักษาสถานะข้อมูลเดิมให้ปลอดภัย 100% | ครอบคำสั่ง `localStorage.setItem` ด้วย `try-catch` ดักจับข้อผิดพลาด ส่ง Error Object ที่ระบุสาเหตุชัดเจน และแจ้งเตือนให้ผู้ใช้ส่งออกสำรองข้อมูล |
| **NFR-RES-03** | การกู้คืนข้อมูล (RPO / RTO) | เป้าหมาย RTO/RPO ระดับชั่วโมง โดยผู้ใช้สามารถกู้คืนข้อมูลได้ในระดับมิลลิวินาทีทันทีที่นำเข้าไฟล์ JSON | บริการ `BackupRestoreService` นำเข้าไฟล์ JSON และแทนที่ข้อมูลลง LocalStorage อย่างปลอดภัยด้วย Atomic Transaction |
| **NFR-RES-04** | การควบคุมเวอร์ชันสกีมา | รองรับการเปลี่ยนผ่านของโครงสร้างข้อมูลในอนาคต (Schema Migration) | ข้อมูลสำรองและข้อมูลใน LocalStorage จะมีฟิลด์ `version: 1` กำกับ เพื่อให้โค้ดเวอร์ชันถัดไปสามารถ Upgrade Schema ได้อย่างปลอดภัย |

---

## 4. ข้อกำหนดด้านคุณภาพโค้ดและการทดสอบ (Maintainability & Testing Standards)

| รหัส NFR | มิติคุณภาพ | ข้อกำหนดและเกณฑ์วัด (Criteria & Benchmark) | กลไกเชิงเทคนิค (Mechanism) |
|---|---|---|---|
| **NFR-TEST-01** | Property-Based Testing | ต้องมีชุดทดสอบคุณสมบัติคงสภาพ (Invariants) ด้วย `fast-check` ครอบคลุม 4 คุณสมบัติหลักอย่างน้อย 100 Runs ต่อคุณสมบัติ | ทดสอบ Invariant ของ Net Balance, Category Sum, Formula Sanitizer, และ Round-Trip Backup Identity |
| **NFR-TEST-02** | Unit Testing Coverage | Unit Tests ด้วย `vitest` ต้องครอบคลุมฟังก์ชันหลักทั้งหมดของ Unit 1 (Repositories, Analytics, Excel, Backup) | ความครอบคลุม (Test Coverage) สูงกว่า 90% ของ Core Logic |
| **NFR-MAINT-01** | Type Safety & Clean Code | บังคับใช้ TypeScript Strict Mode 100% ห้ามใช้ `any` โดยไม่จำเป็น | ตั้งค่า `strict: true` ใน `tsconfig.json` และเปิดใช้งาน ESLint Rules |
