# แผนการออกแบบเชิงฟังก์ชัน (Functional Design Plan) - Unit 1: `core-engine`
# ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker) บน Next.js

---

## 1. วัตถุประสงค์ (Purpose)
ออกแบบตรรกะทางธุรกิจ (Business Logic), โครงสร้างข้อมูลโดเมน (Domain Entities), กฎทางธุรกิจ (Business Rules) และกระบวนการคำนวณและการประมวลผลข้อมูลสำหรับ **Unit 1: `core-engine`** โดยเป็นอิสระจากเทคโนโลยี UI หรือโครงสร้างพื้นฐานภายนอก

---

## 2. ขั้นตอนการดำเนินงาน (Execution Steps)

- [x] **ขั้นตอนที่ 1**: วิเคราะห์บริบทของ Unit 1 (`core-engine`) และ User Stories ที่เกี่ยวข้อง (US-01 ถึง US-14)
- [x] **ขั้นตอนที่ 2**: ระบุคำถามเพื่อความชัดเจนในการออกแบบตรรกะทางธุรกิจ (Embedded Questions with `[Answer]:`)
- [x] **ขั้นตอนที่ 3**: รวบรวมคำตอบและยืนยันข้อกำหนดร่วมกับผู้ใช้งาน
- [x] **ขั้นตอนที่ 4**: จัดทำเอกสารโมเดลตรรกะทางธุรกิจ (`business-logic-model.md`)
  - โครงสร้างการทำงานของ `AnalyticsEngine` (Summary calculation, Category breakdown calculation)
  - กระบวนการสร้างและจัดโครงสร้างไฟล์ Excel 2 ชีทใน `ExcelExportService`
  - ตรรกะการตรวจสอบความปลอดภัยของสูตรคำนวณ (`excelSanitizer`)
  - กระบวนการสำรองและกู้คืนข้อมูล (`BackupRestoreService`)
- [x] **ขั้นตอนที่ 5**: จัดทำเอกสารกฎทางธุรกิจและการตรวจสอบความถูกต้อง (`business-rules.md`)
  - กฎการตรวจสอบจำนวนเงิน (Validation constraints: ค่าบวก, ทศนิยม 2 ตำแหน่ง)
  - กฎการจัดการหมวดหมู่และการป้องกันการลบ (Category Deletion Guard Rules)
  - กฎการกรองข้อมูลตามช่วงเวลา (Date boundary & filter rules)
  - กฎการสุขาภิบาลข้อมูลตัวอักษรเพื่อป้องกัน Formula Injection
- [x] **ขั้นตอนที่ 6**: จัดทำเอกสารเอนทิตีโดเมนและสกีมา (`domain-entities.md`)
  - โครงสร้างและ Schema ของ `Transaction` (Income/Expense)
  - โครงสร้างและ Schema ของ `Category` (System default & Custom)
  - โครงสร้างและ Schema ของ `FinancialSummary` และ `CategoryBreakdown`
  - โครงสร้างและ Schema ของ `BackupData` (พร้อม versioning)
- [x] **ขั้นตอนที่ 7**: นำเสนอผลการออกแบบเชิงฟังก์ชันตามมาตรฐานเพื่อขออนุมัติก่อนเข้าสู่ขั้นตอน NFR Requirements

---

## 3. คำถามเพื่อความชัดเจนในการออกแบบเชิงฟังก์ชัน (Clarification Questions)

### หมวดหมู่ที่ 1: โดเมนและโครงสร้างข้อมูล (Domain & Data Modeling)
1. **รูปแบบทศนิยมของจำนวนเงิน (Amount Precision)**:
   - [Answer]: รองรับทศนิยม 2 ตำแหน่ง ค่ามากกว่า 0 เสมอ (`amount > 0` และปัดเศษทศนิยมไม่เกิน 2 ตำแหน่ง)

2. **วันที่ของรายการ (Transaction Date)**:
   - [Answer]: รูปแบบมาตรฐาน ISO Date String `YYYY-MM-DD` โดยเริ่มต้นเป็นวันปัจจุบัน

3. **คำอธิบาย/บันทึกช่วยจำ (Description/Notes)**:
   - [Answer]: เป็นฟิลด์ทางเลือก (Optional) ความยาวไม่เกิน 255 ตัวอักษร

### หมวดหมู่ที่ 2: กฎทางธุรกิจ (Business Rules & Integrity)
4. **พฤติกรรมการป้องกันการลบหมวดหมู่ (Category Deletion Guard)**:
   - [Answer]: ป้องกันไม่ให้ลบเด็ดขาด (Hard Block) หากยังมีรายการธุรกรรมผูกอยู่ พร้อมแจ้งเตือนจำนวนรายการที่ผูกอยู่

5. **ชุดหมวดหมู่เริ่มต้นของระบบ (Default System Categories)**:
   - [Answer]: 
     - **รายรับ (Income)**: เงินเดือน (Salary), ธุรกิจ/ค้าขาย (Business), โบนัส (Bonus), การลงทุน (Investments), รายได้อื่นๆ (Other Income)
     - **รายจ่าย (Expense)**: อาหารและเครื่องดื่ม (Food & Beverage), การเดินทาง (Transport), ที่อยู่อาศัย/สาธารณูปโภค (Housing & Utilities), ช้อปปิ้ง (Shopping), สุขภาพ/รักษาพยาบาล (Healthcare), การศึกษา (Education), ความบันเทิง (Entertainment), เบ็ดเตล็ด (Miscellaneous)

### หมวดหมู่ที่ 3: การประมวลผลและการส่งออก Excel (Excel Export Logic)
6. **โครงสร้างข้อมูล 2 ชีทในไฟล์ Excel (`.xlsx`)**:
   - [Answer]: 
     - **Sheet 1 ("ภาพรวมและรายรับ" - Overview & Income)**: ส่วนหัวสรุปการเงิน (ยอดรายรับ, รายจ่าย, คงเหลือสุทธิ) + ตารางรายการรายรับทั้งหมด
     - **Sheet 2 ("รายการรายจ่าย" - Expenses)**: ตารางสรุปยอดแยกตามหมวดหมู่รายจ่าย + ตารางรายการรายจ่ายทั้งหมด
     - จัดรูปแบบตัวเลขเป็นสกุลเงิน `#,##0.00` และใส่สีหัวตารางและเส้นขอบสวยงาม

7. **การกู้คืนข้อมูล (Backup & Restore Integrity)**:
   - [Answer]: กู้คืนทั้งรายการและหมวดหมู่ทั้งหมดจากไฟล์สำรอง โดยตรวจสอบความถูกต้องของ Schema ด้วย Zod ก่อนบันทึกลง LocalStorage
