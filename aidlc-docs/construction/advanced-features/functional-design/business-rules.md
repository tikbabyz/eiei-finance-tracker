# Business Rules: Unit 5 (`advanced-features`)

## 1. Recurring Transactions Rules (กฎทางธุรกิจของรายการประจำ)

- **BR-REC-01 (Positive Amount)**: จำนวนเงิน `amount` ของรายการประจำต้องมากกว่า 0 เสมอ (`amount > 0`)
- **BR-REC-02 (Category Integrity)**: หมวดหมู่ `categoryId` ต้องเป็นหมวดหมู่ที่มีอยู่จริงในระบบ หากหมวดหมู่ถูกลบ ระบบจะตั้งค่าเป็นหมวดหมู่เริ่มต้น (เช่น "เบ็ดเตล็ด")
- **BR-REC-03 (Idempotent Processing)**: การประมวลผลสร้างรายการประจำอัตโนมัติจะต้องตรวจสอบ `lastProcessedDate` เสมอ:
  - สำหรับ `monthly`: หากในเดือนปัจจุบันมีการสร้างรายการไปแล้ว (`lastProcessedDate` อยู่ในเดือนปัจจุบัน) จะต้องไม่สร้างซ้ำ
  - สำหรับ `daily`: หากวันที่ปัจจุบันได้ประมวลผลไปแล้ว จะไม่สร้างซ้ำ
  - สำหรับ `weekly`: หากในรอบสัปดาห์ปัจจุบันประมวลผลไปแล้ว จะไม่สร้างซ้ำ
  - สำหรับ `yearly`: หากในปีปัจจุบันประมวลผลไปแล้ว จะไม่สร้างซ้ำ
- **BR-REC-04 (Active State & Date Bounds)**: รายการประจำจะถูกประมวลผลเฉพาะเมื่อ `isActive === true` และวันที่ปัจจุบัน `>= startDate` และ `<= endDate` (กรณีมี `endDate`)
- **BR-REC-05 (Audit Trail & Auto-Naming)**: เมื่อสร้าง Transaction สำเร็จ คำอธิบายรายการจะถูกระบุแท็ก `[รายการประจำ]` เพื่อให้ผู้ใช้งานทราบที่มาของรายการ

## 2. PWA & Offline Support Rules (กฎทางธุรกิจของ PWA)

- **BR-PWA-01 (Offline App Shell)**: Service Worker ต้องแคชไฟล์ CSS, JS, HTML และ Fonts ที่จำเป็น เพื่อให้ผู้ใช้งานเปิดหน้าเว็บและบันทึกข้อมูลลง LocalStorage ได้อย่างสมบูรณ์แม้ไม่มีการเชื่อมต่อเครือข่าย
- **BR-PWA-02 (Seamless Installation)**: รองรับ Event `beforeinstallprompt` เพื่อแสดงปุ่ม "ติดตั้งแอปลงเครื่อง" ในจุดที่สังเกตง่าย และซ่อนปุ่มเมื่อแอปทำงานในโหมด Standalone แล้ว

## 3. High-Fidelity & Modern Interactions Rules (กฎทางธุรกิจของเสียงและมิติ 3D)

- **BR-SENSE-01 (Zero External Audio Dependencies)**: ระบบเสียงทั้งหมดต้องใช้ **Web Audio API AudioContext Synthesizer** (Oscillator + GainNode) เพื่อสังเคราะห์คลื่นเสียงฮาร์มอนิกนุ่มนวล (Soft Sine Chimes) ไม่พึ่งพาไฟล์เสียงภายนอก มั่นใจได้ว่าจะทำงานได้ทันที 100% แม้ออฟไลน์
- **BR-SENSE-02 (Non-Intrusive & Respectful)**: ต้องมีสวิตช์เปิด/ปิดเสียง และต้องปิดเสียงอัตโนมัติหากผู้ใช้ตั้งค่าปิดไว้
- **BR-SENSE-03 (Graceful Fallback)**: หากเบราว์เซอร์ไม่รองรับ Web Audio หรือ Haptic Vibration ให้ระบบทำงานต่อไปได้อย่างราบรื่นโดยไม่เกิด Error ขัดจังหวะผู้ใช้
