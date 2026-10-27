# คำแนะนำในการคอมไพล์และบิลด์ระบบ (Build Instructions)
# CPK Finance Tracker (Next.js App Router & Pure Vanilla CSS)

---

## 1. ข้อกำหนดเบื้องต้น (Prerequisites)

- **เครื่องมือบิลด์ (Build Tool)**: Next.js 16.4.3 (Turbopack Engine)
- **สภาพแวดล้อม (Runtime)**: Node.js >= 20.0.0 (แนะนำ Node.js v22.x LTS)
- **ระบบปฏิบัติการ (OS)**: Windows 10/11, macOS, หรือ Linux
- **แพ็กเกจหลัก (Dependencies)**:
  - `next`: ^16.4.3
  - `react`: 19.2.4
  - `react-dom`: 19.2.4
  - `exceljs`: ^4.4.0 (การสร้างไฟล์ Excel 2 ชีทในเบราว์เซอร์)
  - `zod`: ^4.3.6 (Schema Validation สำหรับความปลอดภัยข้อมูล)
  - `lucide-react`: ^1.16.0 (ชุดไอคอน UI)
- **เครื่องมือพัฒนาและทดสอบ (Dev Dependencies)**:
  - `typescript`: ^5.x
  - `vitest`: ^5.0.5 (Unit & Integration Test Runner)
  - `fast-check`: ^4.5.3 (Property-Based Testing)
  - `@types/node`: ^22.20.5
  - `@types/react`: ^19.x

---

## 2. ขั้นตอนการบิลด์ระบบ (Step-by-Step Build Steps)

### ขั้นตอนที่ 1: ติดตั้งแพ็กเกจ (Install Dependencies)
```bash
npm install
```

### ขั้นตอนที่ 2: ตรวจสอบความถูกต้องของ Type System (Type Check)
```bash
npx tsc --noEmit
```
*ผลลัพธ์ที่คาดหวัง*: 0 errors, Type Safety สมบูรณ์ 100%

### ขั้นตอนที่ 3: คอมไพล์โปรเจกต์สำหรับ Production (Production Build)
```bash
npm run build
```

### ขั้นตอนที่ 4: ตรวจสอบผลลัพธ์การสร้าง (Verify Build Output)
- **หน้าผลลัพธ์ที่สร้าง**:
  - `○ /` (Static Page prerendered)
  - `○ /_not-found` (Custom 404 Page)
- **โฟลเดอร์ผลลัพธ์**: `.next/` ประกอบด้วย optimized client bundles, standalone static HTML, CSS และ chunk scripts
- **เวลาในการบิลด์**: ประมาณ 1.5 - 2.5 วินาที บน Turbopack Engine

### ขั้นตอนที่ 5: เริ่มต้นการทำงานโหมด Production หรือ Development
```bash
# สำหรับโหมด Local Development:
npm run dev

# สำหรับการรัน Production Server ในเครื่อง:
npm run start
```
เปิดเบราว์เซอร์ที่ [http://localhost:3000](http://localhost:3000)

---

## 3. การแก้ไขปัญหาที่อาจพบได้ (Troubleshooting)

### ปัญหา 1: Warning เกี่ยวกับ Viewport ใน Metadata
- **สาเหตุ**: Next.js เวอร์ชันใหม่แนะนำให้แยกการส่งออก `viewport` ออกจาก `metadata`
- **แนวทางแก้ไข**: ใน `src/app/layout.tsx` ได้ทำการส่งออก `export const viewport: Viewport = { ... }` ตามมาตรฐานอย่างถูกต้องแล้ว

### ปัญหา 2: Unstable Date during Prerender
- **สาเหตุ**: การเรียกใช้ `new Date()` ในระหว่าง SSR Prerender ของ Client Components
- **แนวทางแก้ไข**: การคำนวณที่เกี่ยวข้องกับเวลาปัจจุบันถูกหน่วงเวลาผ่าน `isMounted` และ `useEffect` ป้องกันการเกิด Mismatch ใน Next.js 16 อย่างสมบูรณ์
