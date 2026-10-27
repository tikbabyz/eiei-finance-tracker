# เอกสารข้อกำหนดคุณภาพที่ไม่ใช่เชิงฟังก์ชัน (NFR Requirements)
# Unit 2: `web-ui` - ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker)

เอกสารนี้ระบุข้อกำหนดด้านคุณภาพที่ไม่ใช่เชิงฟังก์ชัน (NFR) สำหรับส่วนติดต่อผู้ใช้ (UI/UX) ครอบคลุมด้านสุนทรียภาพทางสายตา (Visual Aesthetics), ประสิทธิภาพการเรนเดอร์, การรองรับอุปกรณ์, และการเข้าถึงได้

---

## 1. ข้อกำหนดด้านความสวยงามและประสบการณ์ผู้ใช้ (Aesthetics & UX)

| รหัส NFR | มิติคุณภาพ | ข้อกำหนดและเกณฑ์วัด (Criteria & Benchmark) | แนวทางเชิงสถาปัตยกรรม (Design System) |
|---|---|---|---|
| **NFR-UI-01** | สุนทรียภาพระดับพรีเมียม (Rich Aesthetics) | ดีไซน์ต้องสร้างความประทับใจตั้งแต่แรกเห็น (WOW Impression) หลีกเลี่ยงความเรียบง่ายระดับ MVP พื้นฐาน | ใช้ Glassmorphism (Backdrop Blur), Gradients ที่นุ่มนวล, ขอบมน (Rounded Corners), และเงาหลายมิติ (Layered Soft Shadows) |
| **NFR-UI-02** | ชุดสีทันสมัย (Modern Palette) | ชุดสีต้องกลมกลืน สบายตา ทั้งในโหมดสว่างและโหมดมืด โดยหลีกเลี่ยงแม่สีดิบ | ใช้โทนสี Indigo/Violet ผสมผสานกับ Emerald Green (รายรับ) และ Rose/Ruby Red (รายจ่าย) บนพื้นหลัง Slate Dark/Light |
| **NFR-UI-03** | ฟอนต์ภาษาไทย (Typography) | การแสดงผลภาษาไทยต้องคมชัด อ่านง่าย สบายตาทุกขนาดหน้าจอ | โหลดฟอนต์ **Prompt** (หัวข้อเด่น) และ **Kanit** (เนื้อหาและตัวเลข) ผ่าน `next/font/google` |
| **NFR-UI-04** | ไมโครแอนิเมชัน (Micro-animations) | ระบบต้องตอบสนองต่อการกระทำของผู้ใช้ด้วยแอนิเมชันที่ลื่นไหล (Smooth Transitions) | มี Hover Effect ยกตัวการ์ดขึ้นเล็กน้อย, Ripple Effect เมื่อกดปุ่ม, และ Modal Fade-in/Scale-in |

---

## 2. ข้อกำหนดด้านประสิทธิภาพการแสดงผล (Rendering Performance)

| รหัส NFR | มิติคุณภาพ | ข้อกำหนดและเกณฑ์วัด (Criteria & Benchmark) | กลไกเชิงเทคนิค (Mechanism) |
|---|---|---|---|
| **NFR-PERF-UI-01** | เฟรมเรตการเรนเดอร์ | แอนิเมชันการสลับแท็บและการเลื่อนหน้าต้องคงระดับ **60 FPS** (เฟรมละไม่เกิน 16.6ms) | ใช้ CSS Hardware Acceleration (`transform`, `opacity`) หลีกเลี่ยงการ Triggers Reflow/Repaint ซ้ำซ้อน |
| **NFR-PERF-UI-02** | การป้องกัน Layout Shift | ค่า Cumulative Layout Shift (CLS) ต้อง **น้อยกว่า 0.05** | กำหนดสัดส่วนและขนาดของคอมโพเนนต์ล่วงหน้า และใช้ `next/font` ที่ปรับขนาด Fallback อัตโนมัติ |
| **NFR-PERF-UI-03** | การตอบสนองตัวกรอง | เมื่อผู้ใช้พิมพ์ค้นหาหรือเปลี่ยนตัวกรองเวลา หน้าจอต้องแสดงผลทันทีโดยไม่มีอาการค้าง (UI Freezing) | ใช้ Pure Function Calculation ใน `AnalyticsEngine` ร่วมกับ React State Batching |

---

## 3. ข้อกำหนดการรองรับอุปกรณ์และการเข้าถึงได้ (Responsive & Accessibility)

| รหัส NFR | มิติคุณภาพ | ข้อกำหนดและเกณฑ์วัด (Criteria & Benchmark) | กลไกเชิงเทคนิค (Mechanism) |
|---|---|---|---|
| **NFR-RESP-01** | Breakpoints หน้าจอ | รองรับการแสดงผลสมบูรณ์แบบบน 3 ขนาดหน้าจอหลัก: Mobile (< 640px), Tablet (640px - 1024px), Desktop (> 1024px) | ใช้ CSS Grid และ Flexbox แบบ Fluid Layout พร้อม Media Queries ปรับเปลี่ยนมุมมอง |
| **NFR-RESP-02** | ขนาดเป้าสัมผัส (Touch Targets) | ปุ่มและไอคอนบนหน้าจอมือถือต้องมีพื้นที่กดอย่างน้อย **44 × 44 พิกเซล** | กำหนด Minimum Width/Height และ Padding ที่เหมาะสมสำหรับปุ่มกด |
| **NFR-A11Y-01** | อัตราส่วนความคมชัดของสี | อัตราส่วนความต่างสี (Contrast Ratio) ระหว่างข้อความและพื้นหลังต้อง **$\ge 4.5:1$** (WCAG 2.1 AA) | ตรวจสอบรหัสสีของทั้ง Light Theme และ Dark Theme ให้ผ่านเกณฑ์สากล |

---

## 4. ข้อกำหนดด้านความปลอดภัยและการทดสอบอัตโนมัติ (Security & Automation)

| รหัส NFR | มิติคุณภาพ | ข้อกำหนดและเกณฑ์วัด (Criteria & Benchmark) | กลไกเชิงเทคนิค (Mechanism) |
|---|---|---|---|
| **NFR-SEC-UI-01** | การป้องกัน XSS | ข้อมูลที่ผู้ใช้พิมพ์ต้องไม่ถูกเรนเดอร์เป็นโค้ด HTML อันตรายเด็ดขาด | ห้ามใช้ `dangerouslySetInnerHTML` โดยเด็ดขาด ใช้ Standard React JSX Escaping 100% |
| **NFR-AUTO-01** | Automation-Friendly Code | ปุ่ม แบบฟอร์ม อินพุต และแท็บ ต้องมี `data-testid` กำกับอย่างเป็นระบบ | กำหนดชื่อ attribute สม่ำเสมอ เช่น `transaction-form-submit`, `category-delete-guard-confirm` |
