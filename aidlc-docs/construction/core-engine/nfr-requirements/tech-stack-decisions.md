# เอกสารการตัดสินใจเลือกเทคโนโลยี (Tech Stack Decisions)
# Unit 1: `core-engine` - ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker)

เอกสารนี้บันทึกเหตุผลและการตัดสินใจเลือกเครื่องมือ ไลบรารี และเทคโนโลยีหลัก (Technical Stack Decisions) สำหรับการพัฒนา Unit 1 (`core-engine`)

---

## 1. ตารางสรุปการตัดสินใจเลือกเทคโนโลยี (Decision Matrix)

| ส่วนประกอบ / ภารกิจ | เทคโนโลยีที่เลือก | ทางเลือกที่ถูกเปรียบเทียบ | เหตุผลในการเลือก (Rationale) |
|---|---|---|---|
| **ภาษาและระบบชนิดข้อมูล** | **TypeScript 5.x (Strict Mode)** | JavaScript ES6, TypeScript Non-strict | ป้องกันข้อผิดพลาดตั้งแต่ขั้นตอนเขียนโค้ด (Compile-time Safety), มี Type Inference ที่แม่นยำ และทำงานสอดคล้องกับ Zod และ Next.js |
| **การตรวจสอบข้อมูลสกีมา (Schema Validation)** | **Zod (v3.x)** | Yup, Joi, Class-validator | รองรับ TypeScript Type Inference (`z.infer<typeof Schema>`) โดยไม่ต้องเขียน Type ซ้ำซ้อน, ขนาดบันเดิลกะทัดรัด, ไม่มี Dependency ภายนอก |
| **การสร้างไฟล์สเปรดชีต Excel (.xlsx)** | **ExcelJS (`exceljs`)** | SheetJS (`xlsx`), xlsx-populate, csv-export | รองรับการจัดสไตล์เซลล์ (สีพื้นหลังหัวตาราง, ฟอนต์ตัวหนา, เส้นขอบตารางบาง, รูปแบบตัวเลขสกุลเงิน `#,##0.00`) สมบูรณ์แบบ, รองรับ Multi-sheet แท้จริง, ทำงานบนเบราว์เซอร์ได้ 100% |
| **การทดสอบอิงคุณสมบัติ (Property-Based Testing)** | **fast-check** | jsverify, QuickCheck port | เครื่องมือมาตรฐานอุตสาหกรรมสำหรับ JavaScript/TypeScript มี Arbitrary Generators ที่ครอบคลุม มีฟังก์ชัน Shrinking ที่ยอดเยี่ยมเพื่อค้นหาเคสทดสอบที่เล็กที่สุดที่ล้มเหลว |
| **เครื่องมือรันการทดสอบ (Test Runner)** | **Vitest** | Jest, Mocha | ทำงานรวดเร็ว รองรับ TypeScript และ ESM ในตัว ไม่ต้องตั้งค่า Babel/ts-jest ซับซ้อน และมี API ที่เข้ากันได้กับ Jest |
| **การจัดเก็บข้อมูลในเบราว์เซอร์ (Persistence)** | **Browser LocalStorage** | IndexedDB, Cookies, In-memory only | เรียบง่าย ตรงตามความต้องการของผู้ใช้ (Zero configuration), ประสิทธิภาพสูงสำหรับการอ่านเขียนข้อมูลขนาดเล็กถึงปานกลาง (< 5 MB), รองรับ Synchronous Access สำหรับ React State |

---

## 2. รายละเอียดการประเมินทางเลือกสำคัญ

### 2.1 การเลือก `exceljs` เหนือ `xlsx` (SheetJS)
- **ประเด็นสำคัญ**: ความต้องการของระบบระบุชัดเจนว่าต้องการไฟล์ Excel 2 ชีทที่มีการจัดรูปแบบสวยงาม มีสีหัวตาราง มีเส้นขอบ และมีการจัดรูปแบบตัวเลขสกุลเงิน
- **เหตุผล**:
  - `SheetJS` (เวอร์ชันฟรี Community Edition) มีข้อจำกัดอย่างมากในการจัดสไตล์เซลล์ (Cell Styling เช่น สีพื้นหลังและเส้นขอบจำเป็นต้องใช้ Pro Edition หรือไลบรารีส่วนขยายที่ไม่เป็นทางการ)
  - `ExcelJS` รองรับ Cell Styling, Multiple Worksheets, Column Widths, Number Formats และ Borders เป็นฟีเจอร์หลัก (First-Class Feature) โดยสมบูรณ์ในใบอนุญาต MIT
  - `ExcelJS` สามารถแปลง Workbook เป็น ArrayBuffer / Blob สำหรับดาวน์โหลดบนเบราว์เซอร์ได้อย่างมีประสิทธิภาพ

### 2.2 การเลือก `fast-check` สำหรับ Property-Based Testing
- **ประเด็นสำคัญ**: ผู้ใช้ต้องการให้มี Property-Based Testing เพื่อทดสอบ Invariants (ความคงสภาพของสมการทางคณิตศาสตร์ และการป้องกัน Injection)
- **เหตุผล**:
  - `fast-check` มี Arbitrary Generators ที่หลากหลาย เช่น `fc.array`, `fc.record`, `fc.float`, `fc.string` ทำให้สามารถจำลองธุรกรรมสุ่มได้นับพันรายการในเสี้ยววินาที
  - มีระบบ Automatic Shrinking: เมื่อพบเคสที่ทำให้ทดสอบล้มเหลว `fast-check` จะตัดทอนข้อมูลสุ่มจนเหลือเคสที่สั้นและง่ายที่สุด ทำให้วิเคราะห์บั๊กได้ทันที

### 2.3 การเลือก `Zod` สำหรับ Runtime & Schema Validation
- **ประเด็นสำคัญ**: ระบบทำงานบนเครื่องไคลเอนต์และเปิดให้ผู้ใช้นำเข้าไฟล์สำรองข้อมูล JSON จากภายนอก จึงมีความเสี่ยงต่อข้อมูลผิดรูปแบบหรือฟิลด์อันตราย
- **เหตุผล**:
  - การใช้ `Zod` ช่วยสร้าง Safe Boundary รอบ Repository และ Backup Service
  - ปฏิเสธข้อมูลที่โครงสร้างไม่สมบูรณ์ทันทีแบบ Atomic ป้องกันข้อมูลใน LocalStorage เสียหาย
