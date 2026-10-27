# แผนการออกแบบสถาปัตยกรรมระดับแอปพลิเคชัน (Application Design Plan)

## 1. วัตถุประสงค์ (Purpose)
กำหนดโครงสร้างสถาปัตยกรรมระดับสูงของระบบเว็บรายรับ-รายจ่าย (Next.js) โดยระบุส่วนประกอบหลัก (Components), หน้าที่ความรับผิดชอบ (Responsibilities), อินเทอร์เฟซและเมธอด (Component Methods & Signatures), เลเยอร์การให้บริการ (Service Layer) และความสัมพันธ์ระหว่างคอมโพเนนต์ (Component Dependencies)

---

## 2. ขั้นตอนการดำเนินงาน (Execution Checklist)

### ส่วนที่ 1: การวางแผนและระบุแนวทางการออกแบบ (Design Planning & Clarification)
- [x] ตอบคำถามระบุแนวทางการออกแบบสถาปัตยกรรม State Management และ Service Layer
- [x] วิเคราะห์คำตอบและยืนยันความชัดเจน
- [x] บันทึกการอนุมัติแนวทางการออกแบบลงใน Audit Trail

### ส่วนที่ 2: การสร้างเอกสารการออกแบบส่วนประกอบ (Component Design)
- [x] สร้างไฟล์ `aidlc-docs/inception/application-design/components.md` (กำหนดคอมโพเนนต์ UI, State Manager, และ Services)
- [x] สร้างไฟล์ `aidlc-docs/inception/application-design/component-methods.md` (กำหนด Method Signatures และ Input/Output Types)
- [x] สร้างไฟล์ `aidlc-docs/inception/application-design/services.md` (กำหนด Storage Service, Analytics Service, Category Service, Excel Service)
- [x] สร้างไฟล์ `aidlc-docs/inception/application-design/component-dependency.md` (สร้าง Dependency Matrix, Data Flow และ Communication Patterns)
- [x] สร้างไฟล์ `aidlc-docs/inception/application-design/application-design.md` (สรุปภาพรวมสถาปัตยกรรมทั้งหมด)
- [x] นำเสนอผลงานเพื่อขออนุมัติก่อนเข้าสู่ขั้นตอน Units Generation

---

## 3. คำถามเพื่อกำหนดทิศทางการออกแบบสถาปัตยกรรม (Design Questions)

กรุณาตอบคำถามด้านล่างเพื่อกำหนดแนวทางในการออกแบบระบบ โดยพิมพ์ตัวอักษรของตัวเลือกที่คุณต้องการหลังแท็ก `[Answer]:`

### คำถามที่ 1: แนวทางการจัดการสถานะข้อมูล (State Management Architecture)
คุณต้องการให้ระบบจัดการข้อมูลธุรกรรมและหมวดหมู่ในระดับแอปพลิเคชันอย่างไร?

A) React Context API + Custom Hooks (`useTransactions`, `useCategories`, `useAnalytics`) ร่วมกับ Repository Pattern — มีโครงสร้างชัดเจน ไม่ต้องติดตั้ง Library ภายนอกเพิ่ม ประสิทธิภาพสูงสำหรับ Next.js

B) Lightweight Global Store (Zustand) — จัดการ State แบบแยกส่วนจาก React Component Tree อย่างเบาบาง

C) Local Component State ร่วมกับ Direct Service Calls — เรียบง่ายที่สุด แต่การแชร์ข้อมูลข้ามคอมโพเนนต์อาจทำได้จำกัด

X) อื่นๆ (โปรดระบุรายละเอียดหลังแท็ก [Answer]: ด้านล่าง)

[Answer]: A

---

### คำถามที่ 2: สถาปัตยกรรมเลเยอร์การจัดเก็บข้อมูล (Storage Layer Design)
คุณต้องการให้การติดต่อกับ LocalStorage ถูกออกแบบอย่างไร?

A) Repository Pattern (`ITransactionRepository`, `ICategoryRepository`) ผ่าน Storage Service พร้อม Schema Versioning และ Data Migration ในตัว — รองรับการอัปเกรดโครงสร้างข้อมูลในอนาคต และง่ายต่อการเขียน Mock Test / PBT

B) Direct LocalStorage Helper Functions — ฟังก์ชัน Utility ดึงและเซฟข้อมูลแบบตรงไปตรงมา

X) อื่นๆ (โปรดระบุรายละเอียดหลังแท็ก [Answer]: ด้านล่าง)

[Answer]: A

---

### คำถามที่ 3: โครงสร้างหน้าจอและเลย์เอาต์ (UI Layout & Navigation Structure)
คุณต้องการให้หน้าจอหลักของเว็บแอปพลิเคชันมีรูปแบบเลย์เอาต์อย่างไร?

A) Modern Single-Page Dashboard — รวมทุกส่วนสำคัญไว้ในหน้าเดียว: การ์ดสรุปยอดด้านบน, กราฟวิเคราะห์สัดส่วน, แถบตัวกรองและค้นหา, ตารางรายการธุรกรรมล่าสุด พร้อม Modal สำหรับเพิ่ม/แก้ไขรายการและจัดการหมวดหมู่ (ใช้งานลื่นไหล ไม่ต้องโหลดหน้าใหม่)

B) Multi-Tab Navigation — แบ่งเป็นแท็บแยกชัดเจน: แท็บ 1 แดชบอร์ดสรุปยอด, แท็บ 2 รายการธุรกรรม, แท็บ 3 จัดการหมวดหมู่, แท็บ 4 Export และตั้งค่า

X) อื่นๆ (โปรดระบุรายละเอียดหลังแท็ก [Answer]: ด้านล่าง)

[Answer]: B

---

### คำถามที่ 4: การประมวลผลการสร้างไฟล์ Excel (Excel Generation Processing)
ต้องการให้การสร้างไฟล์ Excel (.xlsx) แบบ 2 ชีททำงานอย่างไรในเชิงสถาปัตยกรรม?

A) Client-Side Async Service with Visual Feedback — ประมวลผลและสร้างไฟล์ผ่าน JavaScript ใน Browser แบบ Asynchronous พร้อมแสดงปุ่ม Loading/Progress Indicator ระหว่างสร้างไฟล์ และดาวน์โหลดอัตโนมัติเมื่อเสร็จสมบูรณ์

B) Next.js Route Handler (Server-Side Generation) — ส่งข้อมูลไปประมวลผลสร้างไฟล์ Excel ที่ Server Route แล้วส่งกลับมาเป็น Stream Download

X) อื่นๆ (โปรดระบุรายละเอียดหลังแท็ก [Answer]: ด้านล่าง)

[Answer]: A
