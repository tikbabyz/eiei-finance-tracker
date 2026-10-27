# แผนการออกแบบเชิงฟังก์ชัน (Functional Design Plan) - Unit 2: `web-ui`
# ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker) บน Next.js

---

## 1. วัตถุประสงค์ (Purpose)
ออกแบบสถาปัตยกรรมส่วนติดต่อผู้ใช้ (Frontend Architecture), โครงสร้างคอมโพเนนต์ (Component Hierarchy), การจัดการ State (`FinanceContext` & Custom Hooks), ปฏิสัมพันธ์ของผู้ใช้ (User Interactions), และการเชื่อมโยงกับ Unit 1 (`core-engine`) สำหรับ **Unit 2: `web-ui`**

---

## 2. ขั้นตอนการดำเนินงาน (Execution Steps)

- [x] **ขั้นตอนที่ 1**: วิเคราะห์บริบทของ Unit 2 (`web-ui`) และการเชื่อมโยงกับ Core Engine
- [x] **ขั้นตอนที่ 2**: กำหนดคำถามเพื่อความชัดเจนในการออกแบบ UI/UX (Embedded Questions with `[Answer]:`)
- [x] **ขั้นตอนที่ 3**: รวบรวมคำตอบและยืนยันข้อกำหนดร่วมกับผู้ใช้งาน
- [x] **ขั้นตอนที่ 4**: จัดทำเอกสารโครงสร้างคอมโพเนนต์ส่วนหน้า (`frontend-components.md`)
  - ลำดับชั้นคอมโพเนนต์ (Component Hierarchy) ทั้ง 4 แท็บ
  - นิยาม Props และ State ของทุกคอมโพเนนต์
  - ปฏิสัมพันธ์ของผู้ใช้และกระบวนการทำงานของฟอร์ม (Form Interaction Flows)
  - โมเดลการเชื่อมต่อกับ React Context และ Custom Hooks
- [x] **ขั้นตอนที่ 5**: จัดทำเอกสารโมเดลตรรกะการนำเสนอ (`business-logic-model.md`)
  - โครงสร้าง `FinanceContext` และ State Lifecycle
  - การกรองและคำนวณ Reactive State แบบ Realtime เมื่อผู้ใช้สลับตัวกรองเวลา
  - การจัดการ Dialog / Modal และ Toast Notification System
- [x] **ขั้นตอนที่ 6**: จัดทำเอกสารกฎทางธุรกิจของส่วนหน้า (`business-rules.md`)
  - กฎการตรวจสอบแบบฟอร์มบันทึกรายการ (Client-side validation feedback)
  - กฎการแสดงผลและการแจ้งเตือน **Category Deletion Guard** (US-09)
  - กฎการตอบสนองเมื่อเกิดข้อผิดพลาดพื้นที่จัดเก็บเต็ม (Storage Quota Warning)
- [x] **ขั้นตอนที่ 7**: จัดทำเอกสารเอนทิตีส่วนติดต่อผู้ใช้ (`domain-entities.md`)
  - นิยาม UI State Types (ActiveTab, ModalState, ToastNotification, ThemeMode)
- [x] **ขั้นตอนที่ 8**: นำเสนอผลการออกแบบเชิงฟังก์ชันของ Unit 2 ตามมาตรฐานเพื่อขออนุมัติก่อนเข้าสู่ขั้นตอน NFR Requirements

---

## 3. คำถามเพื่อความชัดเจนในการออกแบบส่วนติดต่อผู้ใช้ (Clarification Questions)

### หมวดหมู่ที่ 1: โครงสร้างการนำทางและการจัดวาง (Navigation & Layout)
1. **การสลับแท็บเมนูหลัก (Tab Navigation)**:
   - [Answer]: ใช้การนำทางแบบ 4 แท็บด้านบน (Top Tab Navigation) สลับแท็บได้ทันทีแบบ Single Page Application (SPA) โดยไม่ต้องโหลดหน้าใหม่ ได้แก่:
     1. 📊 ภาพรวม (Dashboard)
     2. 📝 บันทึกรายการ (Transactions)
     3. 🏷️ จัดการหมวดหมู่ (Categories)
     4. 📥 ส่งออกและสำรองข้อมูล (Export & Settings)

### หมวดหมู่ที่ 2: การแสดงผลชาร์ตและการแสดงผลทางสถิติ (Charts & Visualization)
2. **รูปแบบของชาร์ตในหน้าแดชบอร์ด (Chart Implementation)**:
   - [Answer]: ใช้ Custom SVG Data Visualization ที่สวยงาม ทันสมัย แบบ Pure React/Vanilla CSS (Donut Chart สำหรับสัดส่วนค่าใช้จ่าย และ Comparison Bar Chart สำหรับรายรับ-รายจ่าย) โดยไม่ต้องพึ่งไลบรารีภายนอกขนาดใหญ่ ทำให้โหลดได้รวดเร็วทันที

### หมวดหมู่ที่ 3: ระบบธีมและการแจ้งเตือน (Theming & Feedback)
3. **การรองรับ Dark/Light Mode และการแจ้งเตือน**:
   - [Answer]: รองรับทั้งธีมสว่าง (Light Mode) และธีมมืด (Dark Mode) พร้อมปุ่มสลับธีมบนแถบหัวเรื่อง (Header) และมีระบบ Toast Notification ลอยแจ้งเตือนมุมบนขวาเมื่อบันทึก แก้ไข ลบ หรือเกิดข้อผิดพลาด
