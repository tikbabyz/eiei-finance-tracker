# แผนข้อกำหนดด้านคุณภาพที่ไม่ใช่เชิงฟังก์ชัน (NFR Requirements Plan) - Unit 2: `web-ui`
# ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker) บน Next.js

---

## 1. วัตถุประสงค์ (Purpose)
ประเมินและกำหนดข้อกำหนดด้านคุณภาพ (Non-Functional Requirements: NFR) ของส่วนติดต่อผู้ใช้ (UI/UX), ประสิทธิภาพการเรนเดอร์ (Rendering Performance), ความสามารถในการแสดงผลบนหน้าจอทุกขนาด (Responsive Design), การเข้าถึงได้ (Accessibility & Contrast), ความปลอดภัยของส่วนหน้า (UI Security), และการตัดสินใจทางเทคนิคด้านสไตล์และฟอนต์สำหรับ **Unit 2: `web-ui`**

---

## 2. ขั้นตอนการดำเนินงาน (Execution Steps)

- [x] **ขั้นตอนที่ 1**: วิเคราะห์การออกแบบเชิงฟังก์ชัน (Functional Design) ของ Unit 2
- [x] **ขั้นตอนที่ 2**: กำหนดคำถามเพื่อความชัดเจนด้าน NFR ของ UI/UX (Embedded Questions with `[Answer]:`)
- [x] **ขั้นตอนที่ 3**: รวบรวมคำตอบและยืนยันข้อกำหนดร่วมกับผู้ใช้งาน
- [x] **ขั้นตอนที่ 4**: จัดทำเอกสารข้อกำหนด NFR สำหรับส่วนติดต่อผู้ใช้ (`nfr-requirements.md`)
  - ประสิทธิภาพการเรนเดอร์และแอนิเมชัน 60 FPS
  - การตอบสนองบนอุปกรณ์หลากหลายขนาด (Mobile, Tablet, Desktop Responsive Breakpoints)
  - ความคมชัดของสีตามมาตรฐาน WCAG 2.1 AA สำหรับทั้ง Light และ Dark Mode
  - การโหลดและแสดงผลฟอนต์ภาษาไทย (Google Fonts: Prompt / Kanit)
  - ความปลอดภัยของส่วนติดต่อผู้ใช้ (XSS Prevention & CSP Compliance)
- [x] **ขั้นตอนที่ 5**: จัดทำเอกสารการตัดสินใจเลือกเทคโนโลยีส่วนติดต่อผู้ใช้ (`tech-stack-decisions.md`)
  - กลยุทธ์การจัดสไตล์: Vanilla CSS พร้อม CSS Custom Properties (Variables) และ CSS Modules (หลีกเลี่ยง TailwindCSS ตามข้อกำหนด)
  - กลยุทธ์ไอคอน: `lucide-react`
  - กลยุทธ์การโหลดฟอนต์: `next/font/google` (Zero Layout Shift)
- [x] **ขั้นตอนที่ 6**: นำเสนอผลการประเมิน NFR Requirements ตามมาตรฐานเพื่อขออนุมัติก่อนเข้าสู่ขั้นตอน NFR Design

---

## 3. คำถามเพื่อความชัดเจนด้าน NFR (Clarification Questions)

### หมวดหมู่ที่ 1: ประสิทธิภาพและการแสดงผล (Rendering Performance & Typography)
1. **การโหลดฟอนต์ภาษาไทย (Thai Typography)**:
   - [Answer]: ใช้ฟอนต์ **Prompt** และ **Kanit** ผ่าน `next/font/google` เพื่อให้การแสดงผลตัวอักษรภาษาไทยคมชัด สวยงาม และไม่มีปัญหา Layout Shift หรือ Flash of Unstyled Text (FOUT)

2. **ประสิทธิภาพการเรนเดอร์และการสลับแท็บ**:
   - [Answer]: การสลับแท็บและการกรองข้อมูลต้องแสดงผลทันทีภายใน 16 มิลลิวินาที (60 FPS) โดยไม่กระตุก แม้มีรายการธุรกรรมมากกว่า 1,000 รายการ

### หมวดหมู่ที่ 2: ความสะดวกในการใช้งานและการแสดงผลบนมือถือ (Responsive & Usability)
3. **การรองรับหน้าจอมือถือและแท็บเล็ต (Responsive Layout)**:
   - [Answer]: รองรับหน้าจอตั้งแต่ขนาด 360px (Mobile) ขึ้นไปจนถึง 4K Desktop โดยแท็บและตารางจะปรับตัวเป็น Card หรือ Horizontal Scroll อย่างเหมาะสมบนจอมือถือ
