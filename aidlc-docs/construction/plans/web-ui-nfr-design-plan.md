# แผนการออกแบบสถาปัตยกรรมด้านคุณภาพ (NFR Design Plan) - Unit 2: `web-ui`
# ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker) บน Next.js

---

## 1. วัตถุประสงค์ (Purpose)
ออกแบบสถาปัตยกรรมดีไซน์ซิสเต็ม (Design System Architecture), โทเค็นสีและฟอนต์ (CSS Design Tokens), สถาปัตยกรรมชาร์ตเวกเตอร์ SVG (Mathematical Arc Geometry), และรูปแบบการเข้าถึง (Accessibility & Theming Patterns) สำหรับ **Unit 2: `web-ui`**

---

## 2. ขั้นตอนการดำเนินงาน (Execution Steps)

- [x] **ขั้นตอนที่ 1**: วิเคราะห์ข้อกำหนด NFR ของส่วนติดต่อผู้ใช้ Unit 2
- [x] **ขั้นตอนที่ 2**: กำหนดคำถามเพื่อความชัดเจนด้านการออกแบบสถาปัตยกรรม UI (Embedded Questions with `[Answer]:`)
- [x] **ขั้นตอนที่ 3**: รวบรวมคำตอบและยืนยันแนวทางการออกแบบร่วมกับผู้ใช้งาน
- [x] **ขั้นตอนที่ 4**: จัดทำเอกสารรูปแบบการออกแบบสถาปัตยกรรม UI (`nfr-design-patterns.md`)
  - โครงสร้าง CSS Custom Properties (Theme Tokens: Background, Surface, Card, Primary, Danger, Text)
  - รูปแบบการคำนวณพิกัดเชิงขั้วของ SVG Donut Chart (Polar-to-Cartesian Mathematical Geometry)
  - รูปแบบการจัดการ Toast Notification Queue
  - รูปแบบการจัดการ Modal Focus & Backdrop Filter (Glassmorphism)
- [x] **ขั้นตอนที่ 5**: จัดทำเอกสารส่วนประกอบเชิงตรรกะของ UI (`logical-components.md`)
  - โครงสร้างและคุณสมบัติของคอมโพเนนต์ UI พื้นฐาน (Button, Card, Modal, Input, Select, Badge, Toast)
  - การจัดวาง CSS Breakpoints และ Responsive Fluid Container
  - แผนผังการทำงานของ `FinanceContext` กับ LocalStorage Rehydration
- [x] **ขั้นตอนที่ 6**: นำเสนอผลการออกแบบ NFR Design ตามมาตรฐานเพื่อขออนุมัติก่อนเข้าสู่ขั้นตอน Code Generation

---

## 3. คำถามเพื่อความชัดเจนด้านการออกแบบ UI (Clarification Questions)

### หมวดหมู่ที่ 1: ดีไซน์ซิสเต็มและการจัดการธีม (Design System & Theme Tokens)
1. **โทเค็นสีสำหรับ Glassmorphism และการเปลี่ยนธีม**:
   - [Answer]: ใช้ CSS Custom Properties กำหนดค่าสีระดับ HSL/HEX ใน `:root` สำหรับ Light Theme และ `[data-theme="dark"]` หรือ `.dark` สำหรับ Dark Theme พร้อมค่า `backdrop-filter: blur(12px)` เพื่อให้เอฟเฟกต์กระจกโปร่งแสงทำงานได้กลมกลืน

### หมวดหมู่ที่ 2: สถาปัตยกรรมกราฟิก SVG (SVG Geometry)
2. **การคำนวณส่วนโค้งของ SVG Donut Chart**:
   - [Answer]: ใช้อัลกอริทึมเรขาคณิตแปลงมุมองศา (Angles) เป็นพิกัด X/Y (`PolarToCartesian`) เพื่อสร้าง SVG Path สำหรับแต่ละส่วนของวงกลม พร้อมช่องว่าง (Gap) เล็กน้อยระหว่างส่วนโค้งเพื่อความประณีตสวยงาม
