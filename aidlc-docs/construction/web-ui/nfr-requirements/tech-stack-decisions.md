# เอกสารการตัดสินใจเลือกเทคโนโลยีส่วนติดต่อผู้ใช้ (Tech Stack Decisions)
# Unit 2: `web-ui` - ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker)

เอกสารนี้บันทึกการตัดสินใจเลือกเครื่องมือ สถาปัตยกรรมการจัดสไตล์ และไลบรารีสำหรับการพัฒนาส่วนติดต่อผู้ใช้ (Unit 2: `web-ui`)

---

## 1. ตารางเปรียบเทียบและการตัดสินใจ (Decision Matrix)

| ส่วนประกอบ / ภารกิจ | เทคโนโลยีที่เลือก | ทางเลือกที่ถูกเปรียบเทียบ | เหตุผลในการเลือก (Rationale) |
|---|---|---|---|
| **การจัดสไตล์และดีไซน์ซิสเต็ม (Styling)** | **Vanilla CSS + CSS Custom Properties & CSS Modules** | TailwindCSS, Styled-Components, Emotion | ปฏิบัติตามกฎของโปรเจกต์อย่างเคร่งครัด (Vanilla CSS For Maximum Flexibility), ควบคุม Glassmorphism, Micro-animations และ Theme Tokens ได้อย่างสมบูรณ์แบบโดยไม่ต้องพึ่ง Utility Class ภายนอก |
| **การจัดการฟอนต์ภาษาไทย (Typography)** | **`next/font/google` (Prompt & Kanit)** | WebFont CDN, Local TTF Files | ทำงานร่วมกับ Next.js ได้อย่างไร้รอยต่อ มีการ Preload และ Self-host ฟอนต์อัตโนมัติ ทำให้เว็บเปิดได้รวดเร็วและไม่มีปัญหา Cumulative Layout Shift (CLS) |
| **การแสดงผลชาร์ตและสถิติ (Data Visualization)** | **Custom React SVG Components** | Chart.js, Recharts, ApexCharts | ประหยัดขนาดบันเดิลลงได้มากกว่า 500 KB, ปราศจากปัญหา SSR Hydration Mismatch ใน Next.js App Router, ปรับแต่งสีด้วย CSS Variables และรองรับ Responsive ได้สมบูรณ์แบบ |
| **ชุดไอคอนส่วนต่อประสาน (Iconography)** | **Lucide React (`lucide-react`)** | FontAwesome, Material Icons | มีขนาดเบา รองรับ Tree-shaking (นำเข้าเฉพาะไอคอนที่ใช้), สไตล์มินิมอลโมเดิร์น และมีไอคอนครอบคลุมหมวดหมู่การเงินครบถ้วน |
| **การจัดการ State ส่วนหน้า (Client State)** | **React Context API + Custom Hooks** | Redux Toolkit, Zustand, MobX | เรียบง่าย ตรงไปตรงมา มีประสิทธิภาพสูงสำหรับสเกลของแอปพลิเคชัน ไม่เพิ่มขนาดบันเดิล และเชื่อมต่อกับ Unit 1 Repositories ได้โดยตรง |

---

## 2. รายละเอียดข้อดีของ Custom SVG Visualization
- ไม่ต้องโหลดไลบรารีขนาดใหญ่เข้าสู่เบราว์เซอร์
- เรนเดอร์ได้ทันทีในระดับมิลลิวินาที
- สีสันและเอฟเฟกต์ Glow/Shadow ปรับตามโหมด Light/Dark ได้ทันทีผ่าน CSS Variables
- คมชัดทุกความละเอียดหน้าจอ (Retina & 4K Displays)
