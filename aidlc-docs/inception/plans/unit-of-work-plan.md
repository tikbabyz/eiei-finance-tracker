# แผนการแบ่งหน่วยย่อยของงาน (Unit of Work Plan)

## 1. วัตถุประสงค์ (Purpose)
แบ่งระบบเว็บรายรับ-รายจ่ายออกเป็นหน่วยการทำงาน (Units of Work) ที่มีความชัดเจน เป็นอิสระ และจัดการได้ง่าย พร้อมกำหนดความสัมพันธ์และการแมป User Stories สู่แต่ละหน่วย เพื่อเตรียมความพร้อมสำหรับ **CONSTRUCTION PHASE (Per-Unit Loop)**

---

## 2. ขั้นตอนการดำเนินงาน (Execution Checklist)

### ส่วนที่ 1: การวางแผนและตอบคำถามกำหนดขอบเขตหน่วยงาน (Planning & Clarification)
- [x] ตอบคำถามระบุแนวทางการแบ่ง Unit of Work และลำดับการพัฒนา
- [x] วิเคราะห์คำตอบและยืนยันความชัดเจน
- [x] บันทึกการอนุมัติแผนการแบ่ง Unit of Work ลงใน Audit Trail

### ส่วนที่ 2: การสร้างเอกสาร Unit of Work (Unit Artifacts Generation)
- [x] สร้างไฟล์ `aidlc-docs/inception/application-design/unit-of-work.md` (กำหนดนิยามของแต่ละ Unit, ความรับผิดชอบ, และกลยุทธ์การจัดวางโค้ด)
- [x] สร้างไฟล์ `aidlc-docs/inception/application-design/unit-of-work-dependency.md` (สร้าง Dependency Matrix และลำดับการพัฒนา)
- [x] สร้างไฟล์ `aidlc-docs/inception/application-design/unit-of-work-story-map.md` (แมป User Stories US-01 ถึง US-14 สู่แต่ละ Unit)
- [x] นำเสนอผลงานเพื่อขออนุมัติก่อนเข้าสู่ CONSTRUCTION PHASE

---

## 3. คำถามเพื่อกำหนดทิศทางการแบ่งหน่วยงาน (Decomposition Questions)

กรุณาตอบคำถามด้านล่างเพื่อกำหนดแนวทางในการแบ่ง Unit of Work โดยพิมพ์ตัวอักษรของตัวเลือกที่คุณต้องการหลังแท็ก `[Answer]:`

### คำถามที่ 1: การแบ่งหน่วยการทำงานของระบบ (Unit Decomposition Granularity)
คุณต้องการให้แบ่งหน่วยงาน (Units of Work) ของโปรเจกต์นี้อย่างไร?

A) แบ่งเป็น 2 หน่วยการทำงานที่ชัดเจน (Recommended):
   - **Unit 1: `core-engine`** — Data Models, Zod Schemas, Storage Repository, Analytics Calculation Engine, Excel Export Service พร้อม Formula Sanitizer, Backup & Restore Service และชุดทดสอบ Property-Based Testing
   - **Unit 2: `web-ui`** — โครงสร้าง Next.js App Router, Theme & Responsive Styling, Tab Navigation (4 แท็บ), Dashboard Cards & Charts, Transaction Form/Table, Category Manager และ Export/Backup UI
   *(ข้อดี: สามารถทดสอบตรรกะทางธุรกิจและการสร้าง Excel ให้ถูกต้องแม่นยำ 100% ก่อนนำไปประกอบกับ UI)*

B) รวมเป็นหน่วยงานเดียว (1 Unified Unit: `expense-tracker-app`):
   - พัฒนาทุกส่วนร่วมกันใน Loop เดียว

X) อื่นๆ (โปรดระบุรายละเอียดหลังแท็ก [Answer]: ด้านล่าง)

[Answer]: A

---

### คำถามที่ 2: ลำดับการพัฒนาและการทดสอบ (Development & Testing Order)
ต้องการให้ลำดับการพัฒนาใน Construction Phase ดำเนินการอย่างไร?

A) Core First — ออกแบบและสร้าง Unit 1 (`core-engine`) พร้อมรัน Unit Tests และ Property-Based Tests (PBT) ให้ผ่านสมบูรณ์ก่อน จากนั้นจึงต่อยอดพัฒนา Unit 2 (`web-ui`) ที่เรียกใช้งาน Core Engine

B) UI First — ออกแบบและสร้างส่วนติดต่อผู้ใช้ (Unit 2) ก่อน จากนั้นจึงสร้าง Core Engine ภายหลัง

X) อื่นๆ (โปรดระบุรายละเอียดหลังแท็ก [Answer]: ด้านล่าง)

[Answer]: A

---

### คำถามที่ 3: โครงสร้างการจัดระเบียบโค้ด (Code Organization Strategy)
สำหรับโปรเจกต์ใหม่ (Greenfield) นี้ ต้องการให้จัดวางโฟลเดอร์ซอร์สโค้ดในรูปแบบใด?

A) Layered Modular Structure (`src/types/`, `src/services/`, `src/context/`, `src/hooks/`, `src/components/`, `tests/`) — โครงสร้างมาตรฐานของ Next.js แยกความรับผิดชอบตามประเภทไฟล์ ค้นหาและดูแลรักษาง่าย

B) Feature-Sliced Structure (`src/features/transactions/`, `src/features/analytics/`, `src/features/excel/`) — แยกโฟลเดอร์ตามฟีเจอร์

X) อื่นๆ (โปรดระบุรายละเอียดหลังแท็ก [Answer]: ด้านล่าง)

[Answer]: A

