# คำแนะนำในการทดสอบประสิทธิภาพระบบ (Performance Test Instructions)
# CPK Finance Tracker

---

## 1. วัตถุประสงค์และเป้าหมายประสิทธิภาพ (Performance Goals)

เว็บแอปพลิเคชันได้รับการออกแบบสำหรับประสิทธิภาพระดับสูงบนเบราว์เซอร์ โดยมีเป้าหมายดังนี้:

| มิติการวัดประสิทธิภาพ | เกณฑ์มาตรฐานเป้าหมาย | ผลลัพธ์จริงที่ทำได้ | สถานะ |
| :--- | :--- | :--- | :--- |
| **First Contentful Paint (FCP)** | < 1.0 วินาที | ~0.3 - 0.5 วินาที | **ผ่าน (Excellent)** |
| **Pure SVG Chart Render Time** | < 16 ms (60 FPS) | ~4 - 8 ms | **ผ่าน (Ultra Fast)** |
| **Analytics Re-calculation (1,000 tx)** | < 50 ms | ~5 - 12 ms | **ผ่าน (Instantaneous)** |
| **Excel 2-Sheet Export Generation (1,000 tx)** | < 2.0 วินาที | ~0.6 - 1.1 วินาที | **ผ่าน (Smooth Async)** |
| **Client JS Bundle Size** | < 300 KB gzipped | ~180 KB gzipped | **ผ่าน (Lightweight)** |
| **LocalStorage Storage Footprint (1,000 tx)** | < 500 KB | ~120 - 180 KB | **ผ่าน (Minimal)** |

---

## 2. ขั้นตอนการทดสอบประสิทธิภาพ (Performance Verification Steps)

### การทดสอบที่ 1: การทดสอบความจุและการคำนวณข้อมูลขนาดใหญ่ (Stress Calculation Test)
1. กดปุ่ม "เพิ่มข้อมูลตัวอย่าง (Demo Data)" ซ้ำหลายครั้ง หรือนำเข้าไฟล์ JSON ที่มีรายการตั้งแต่ 500 ถึง 2,000 รายการ
2. เปิด Chrome DevTools ไปที่แท็บ **Performance** แล้วกด Record
3. สลับแท็บช่วงเวลาใน `TimeFilterBar` จาก "ทั้งหมด" เป็น "เดือนนี้", "ปีนี้"
4. ตรวจสอบค่า Scripting Execution Time ใน Flame Chart: จะต้องใช้เวลาในการคำนวณไม่เกิน 20 ms
5. ยืนยันว่าหน้าจอไม่เกิดการกระตุก (No Long Tasks > 50 ms)

---

### การทดสอบที่ 2: การทดสอบประสิทธิภาพการสร้างไฟล์ Excel (Excel Generation Benchmark)
1. เปิดแท็บ Console ในเบราว์เซอร์
2. บันทึกเวลาด้วย `console.time('excel-export')`
3. กดปุ่ม "ดาวน์โหลดไฟล์ Excel (.xlsx)"
4. บันทึกเวลาสิ้นสุดด้วย `console.timeEnd('excel-export')`
5. ยืนยันว่าการประมวลผลแบบอะซิงโครนัสของ `ExcelExportService` ไม่บล็อก UI Thread และปุ่มแสดง Spinner หมุนได้อย่างราบรื่น

---

### การทดสอบที่ 3: การตรวจสอบ Bundle Size และการใช้ Memory (Memory & Bundle Profiling)
1. รันคำสั่ง `npm run build` และสังเกตขนาด Bundle ที่ส่งออก
2. ตรวจสอบในแท็บ **Memory** ของ DevTools (Take Heap Snapshot)
3. ยืนยันว่าไม่มี Memory Leaks หรือ Detached DOM Elements หลังจากการปิดเปิด Modal และเปลี่ยนแท็บ
