# เอกสารข้อกำหนดความต้องการของระบบ (Requirements Document)
# ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker) พร้อม Export Excel

## 1. Intent Analysis Summary (บทวิเคราะห์เจตจำนง)
- **User Request**: "ทำเว็บรายรับ รายจ่าย export เป็น excel ตอบทุกอย่างเป็นภาษาไทย โดย ใช้ next js"
- **Request Type**: New Project (Greenfield Web Application)
- **Scope Estimate**: System-wide (เว็บแอปพลิเคชันเต็มรูปแบบบน Next.js พร้อมฟังก์ชันบันทึก, กราฟสถิติ, จัดการหมวดหมู่, สำรองข้อมูล และส่งออก Excel)
- **Complexity Estimate**: Moderate (มีตรรกะคำนวณทางการเงิน, การสร้างและจัดสไตล์ไฟล์ Excel 2 ชีท, Data Visualization, กฎด้าน Security, Resiliency และ Property-Based Testing)

---

## 2. ภาพรวมของระบบ (System Overview)
ระบบบันทึกและบริหารจัดการรายรับ-รายจ่ายส่วนบุคคล/ธุรกิจขนาดย่อม พัฒนาด้วย Next.js (React / TypeScript) รองรับภาษาไทย 100% ออกแบบเน้นความสวยงามทันสมัย (Modern Premium UI) มีความลื่นไหล รองรับทั้งหน้าจอคอมพิวเตอร์และอุปกรณ์เคลื่อนที่ ข้อมูลจัดเก็บภายในเครื่องผ่าน Browser LocalStorage พร้อมระบบสำรอง/กู้คืนข้อมูล (JSON Backup & Restore) และความสามารถในการส่งออกรายงานเป็นไฟล์ Excel (.xlsx) แบบแยก 2 ชีทที่มีการจัดรูปแบบสวยงาม

---

## 3. ข้อกำหนดเชิงฟังก์ชัน (Functional Requirements)

### FR-01: การจัดการธุรกรรมรายรับ-รายจ่าย (Transaction Management)
- **FR-01.1**: บันทึกรายการใหม่ได้ทั้งประเภท **รายรับ (Income)** และ **รายจ่าย (Expense)**
- **FR-01.2**: ข้อมูลที่บันทึกประกอบด้วย:
  - วันที่และเวลาทำรายการ (Date & Time Picker ในรูปแบบ พ.ศ./ค.ศ. ภาษาไทย)
  - ประเภท (รายรับ / รายจ่าย)
  - หมวดหมู่ (Category)
  - จำนวนเงิน (Amount) - ตรวจสอบตัวเลขทศนิยมไม่เกิน 2 ตำแหน่ง และค่ามากกว่า 0
  - หมายเหตุ / คำอธิบายเพิ่มเติม (Note / Description)
- **FR-01.3**: สามารถแก้ไข (Edit) และลบ (Delete) รายการที่เคยบันทึกไว้ได้ พร้อมกล่องยืนยันก่อนลบ (Confirmation Dialog)
- **FR-01.4**: แสดงรายการธุรกรรมในรูปแบบตารางและรายการการ์ด มีสัญลักษณ์/สีบ่งบอกประเภทชัดเจน (สีเขียวสำหรับรายรับ, สีแดงสำหรับรายจ่าย) พร้อมแบ่งหน้า (Pagination) หรือเลื่อนดูข้อมูลได้อย่างมีประสิทธิภาพ

### FR-02: แดชบอร์ดและสรุปภาพรวมทางการเงิน (Dashboard & Analytics)
- **FR-02.1**: การ์ดแสดงสรุปยอดรวม:
  - **รายรับรวม (Total Income)**
  - **รายจ่ายรวม (Total Expense)**
  - **ยอดเงินคงเหลือสุทธิ (Net Balance)**
- **FR-02.2**: ตัวกรองช่วงเวลา (Time Filter):
  - ทั้งหมด (All time)
  - รายวัน (Today / Specific Day)
  - รายเดือน (Current Month / Specific Month)
  - รายปี (Yearly)
  - กำหนดช่วงวันที่เอง (Custom Date Range)
- **FR-02.3**: แผนภูมิสรุปข้อมูล (Interactive Charts):
  - แผนภูมิวงกลม/โดนัท (Donut Chart) แสดงสัดส่วนรายจ่ายแยกตามหมวดหมู่
  - แผนภูมิแท่ง/เส้น (Bar/Line Chart) เปรียบเทียบรายรับและรายจ่ายในแต่ละช่วงเวลา

### FR-03: การจัดการหมวดหมู่ (Category Management)
- **FR-03.1**: หมวดหมู่เริ่มต้น (Default Pre-populated Categories):
  - *รายรับ*: เงินเดือน, โบนัส, รายได้เสริม/ฟรีแลนซ์, ผลตอบแทนการลงทุน, อื่นๆ
  - *รายจ่าย*: อาหารและเครื่องดื่ม, การเดินทาง/ยานพาหนะ, ที่อยู่อาศัย/ค่าเช่า, สาธารณูปโภค (ค่าน้ำ/ค่าไฟ/อินเทอร์เน็ต), ช้อปปิ้ง, สุขภาพและการรักษา, บันเทิง/สันทนาการ, อื่นๆ
- **FR-03.2**: ผู้ใช้สามารถสร้างหมวดหมู่ใหม่ กำหนดชื่อหมวดหมู่ เลือกไอคอน และเลือกสีประจำหมวดหมู่ได้
- **FR-03.3**: สามารถลบหมวดหมู่ที่สร้างขึ้นเองได้ โดยมีกลไกป้องกันไม่ให้ลบหมวดหมู่ที่ยังมีรายการผูกอยู่

### FR-04: การส่งออกไฟล์ Excel (Excel Export .xlsx)
- **FR-04.1**: ส่งออกเป็นไฟล์ `.xlsx` ที่มีโครงสร้าง 2 ชีทตามที่ผู้ใช้เลือก:
  - **ชีทที่ 1: ภาพรวมและรายรับ (Overview & Income)**:
    - ส่วนหัวสรุป: วันที่จัดทำรายงาน, ช่วงเวลาที่กรอง, ยอดรวมรายรับ, ยอดรวมรายจ่าย, ยอดเงินคงเหลือสุทธิ
    - ตารางรายการรายรับทั้งหมด: วันที่, หมวดหมู่, จำนวนเงิน (บาท), หมายเหตุ
  - **ชีทที่ 2: รายการรายจ่าย (Expenses)**:
    - ตารางสรุปยอดแยกตามหมวดหมู่รายจ่าย
    - ตารางรายการรายจ่ายทั้งหมด: วันที่, หมวดหมู่, จำนวนเงิน (บาท), หมายเหตุ
- **FR-04.2**: การจัดรูปแบบเซลล์ (Cell Formatting):
  - หัวตารางมีสีพื้นหลัง ตัวอักษรหนา ชัดเจน
  - คอลัมน์จำนวนเงินจัดฟอร์แมตเป็นตัวเลขทางการเงิน มีเครื่องหมายจุลภาคและทศนิยม 2 ตำแหน่ง (เช่น `#,##0.00`)
  - คอลัมน์วันที่จัดฟอร์แมตอ่านง่าย (เช่น `YYYY-MM-DD` หรือ วัน เดือน ปี ภาษาไทย)
  - บรรทัดสรุปยอดรวม (Total Row) ด้านล่างของตาราง

### FR-05: การสำรองและกู้คืนข้อมูล (Backup & Restore)
- **FR-05.1**: สามารถส่งออกข้อมูลทั้งหมดเป็นไฟล์ JSON (Export Data Backup) เก็บไว้ในเครื่องเพื่อความปลอดภัย
- **FR-05.2**: สามารถนำเข้าไฟล์สำรองข้อมูล (Import Data Backup) เพื่อกู้คืนข้อมูลกลับมาได้ พร้อมการตรวจสอบความถูกต้องของโครงสร้างไฟล์ (Schema Validation)

### FR-06: งบประมาณรายเดือนและการจัดสรรเงินเดือน (Budget & Salary Allocation)
- **FR-06.1**: กำหนดเพดานงบประมาณรายจ่ายประจำเดือน (Overall & Category Budget Limits)
- **FR-06.2**: แนะนำการจัดสรรเงินเดือนตามหลัก 50/30/20, 60/20/20, 50/20/30 พร้อมการถ่วงน้ำหนักตามพฤติกรรมจริง

### FR-07: การติดตั้งลงอุปกรณ์เคลื่อนที่และโหมดออฟไลน์ (PWA - Progressive Web App)
- **FR-07.1**: Web App Manifest (`manifest.json` หรือ Next.js `manifest.ts`) รองรับการติดตั้งแบบ Standalone (Add to Home Screen)
- **FR-07.2**: Service Worker (`sw.js`) สำหรับ Pre-cache ทรัพยากรสถิตย์และ App Shell เพื่อให้เปิดใช้งานแบบออฟไลน์ได้ 100%
- **FR-07.3**: ปุ่ม/แบนเนอร์แนะนำการติดตั้งแอป (PWA Install Button / Banner) ที่ทำงานร่วมกับ `beforeinstallprompt`

### FR-08: การจัดการรายการธุรกรรมที่เกิดขึ้นประจำ (Recurring Transactions)
- **FR-08.1**: ตั้งค่ารายการประจำ เช่น เงินเดือน, ค่าเช่าบ้าน, ค่าผ่อนรถ, ค่าบริการรายเดือน (Subscriptions) พร้อมกำหนดความถี่ (รายวัน, สัปดาห์, เดือน, ปี) และระบุวันในเดือน
- **FR-08.2**: ระบบตรวจจับและสร้างเป็นรายการธุรกรรมจริงให้อัตโนมัติเมื่อถึงกำหนด (Idempotent Auto-Generation) ไม่สร้างซ้ำซ้อน
- **FR-08.3**: ส่วนจัดการรายการประจำ (ดูรายการ, เปิด/พักการทำงาน, แก้ไข, ลบ)

### FR-09: ปฏิสัมพันธ์และความสมจริงขั้นสูง (High-Fidelity & Modern Interactions)
- **FR-09.1**: 3D Parallax Tilt Effect สำหรับการ์ดสรุปยอด มีการคำนวณมุมเอียงตามการเคลื่อนที่ของเมาส์/สัมผัส พร้อมแสงเงาสะท้อน (Specular Highlight)
- **FR-09.2**: ระบบเสียงสังเคราะห์ผ่าน Web Audio API (Coin Drop Chime เมื่อหยอดเงินออม, Celebration Chord เมื่อครบเป้าหมาย, Action Clicks) โดยไม่ใช้ไฟล์เสียงภายนอก
- **FR-09.3**: Micro-animations: Confetti ปาร์ตี้เฉลิมฉลอง และเหรียญลอย (Coin Drop Effect)
- **FR-09.4**: Haptic Feedback ผ่าน `navigator.vibrate` บนอุปกรณ์ที่รองรับ และมีสวิตช์เปิด/ปิดเสียงและเอฟเฟกต์

---

## 4. ข้อกำหนดที่สอดคล้องกับ Extensions (Extension Requirements)

### 4.1 Security Baseline Requirements (SECURITY)
- **SEC-01 (Formula Injection Prevention)**: ป้องกัน CSV/Excel Formula Injection โดยทำการ Escape ข้อความในช่องหมายเหตุหรือชื่อหมวดหมู่ที่ขึ้นต้นด้วย `=`, `+`, `-`, `@` ก่อนนำเข้าสู่ไฟล์ Excel
- **SEC-02 (Input Validation & Sanitization - SECURITY-05)**: ตรวจสอบข้อมูลนำเข้าทุกฟิลด์ด้วย Zod Schema ทั้งฝั่ง Client และ Data Store ป้องกัน XSS และข้อมูลผิดประเภท
- **SEC-03 (HTTP Security Headers - SECURITY-04)**: ตั้งค่าความปลอดภัยใน Next.js Config:
  - `Content-Security-Policy`: รัดกุม ไม่อนุญาต inline script ที่ไม่ปลอดภัย
  - `X-Frame-Options`: DENY
  - `X-Content-Type-Options`: nosniff
  - `Referrer-Policy`: strict-origin-when-cross-origin
- **SEC-04 (Application Logging - SECURITY-03)**: มีระบบบันทึก Log ภายในแอปพลิเคชันสำหรับติดตามข้อผิดพลาด โดยไม่บันทึกข้อมูลส่วนบุคคลที่ละเอียดอ่อน

### 4.2 Resiliency Baseline Requirements (RESILIENCY)
- **RES-01 (Critical Workload Classification - RESILIENCY-01)**:
  - ระดับ Critical: ฟังก์ชันบันทึกและคำนวณยอดเงิน (Transaction State & Storage)
  - ระดับ High: ฟังก์ชัน Export Excel และ Backup/Restore
  - ระดับ Medium: กราฟสถิติและการแสดงผลแดชบอร์ด
- **RES-02 (RTO/RPO Targets & DR Strategy - RESILIENCY-02)**:
  - กำหนดเป้าหมาย RTO/RPO: Hours ตามที่ผู้ใช้เลือก (Option A)
  - กลยุทธ์ Backup & Restore: รองรับการสำรองข้อมูลผ่านไฟล์ JSON Backup/Restore และกู้คืนไฟล์ได้ทันที
- **RES-03 (Change Management - RESILIENCY-03)**:
  - อิงตามกระบวนการจัดการการเปลี่ยนแปลงขององค์กร (Option A)
- **RES-04 (CI/CD & Rollback - RESILIENCY-04)**:
  - สภาพแวดล้อม: Local development และ execution ผ่าน `npm run dev` / `npm run build` (Option C)
  - กลไก Rollback: Version-pinned Git commit rollback (Option A)
- **RES-05 (Regional Topology - RESILIENCY-08)**:
  - Single-region / Client-side Single Host (Option A)
- **RES-06 (Error Handling & Graceful Degradation - RESILIENCY-10)**:
  - จัดการกรณี LocalStorage เต็ม (QuotaExceededError) หรือข้อมูลเสียหาย โดยมี Fallback UI และแจ้งเตือนผู้ใช้อย่างชัดเจน

### 4.3 Property-Based Testing Requirements (PBT)
- **PBT-01 (Round-trip Properties - PBT-02)**:
  - การแปลงข้อมูล Transaction -> JSON -> Transaction ต้องได้ค่าเดิมเสมอ (Identity Preservation)
  - การแปลง Backup Export -> Import ต้องได้รายการและหมวดหมู่ครบถ้วนไม่ผิดเพี้ยน
- **PBT-02 (Invariants - PBT-03)**:
  - ยอดคงเหลือสุทธิ (Net Balance) ต้องเท่ากับ ผลรวมรายรับ ลบด้วย ผลรวมรายจ่าย เสมอ สำหรับชุดข้อมูลสุ่มใดๆ
  - ยอดรวมของแต่ละหมวดหมู่ ต้องเท่ากับผลรวมของรายการในหมวดหมู่นั้นเสมอ
  - จำนวนเงินของทุกรายการต้องเป็นจำนวนบวกเสมอ (> 0)
- **PBT-03 (Idempotency - PBT-04)**:
  - การคำนวณผลสรุปจากชุดข้อมูลเดิมซ้ำๆ ต้องให้ผลลัพธ์เท่ากันเสมอ (Pure Calculation Function)

---

## 5. ข้อกำหนดด้านเทคโนโลยีและสถาปัตยกรรม (Tech Stack & Architecture)
- **Framework**: Next.js (App Router, React 19 / 18, TypeScript)
- **Styling**: Vanilla CSS / CSS Modules พร้อม Modern Design System (CSS Variables, Glassmorphism, Responsive Grid, Smooth Micro-animations, Dark/Light Mode support)
- **Excel Generation**: `xlsx` (SheetJS) หรือ `exceljs` สำหรับสร้างไฟล์ `.xlsx` แบบ 2 ชีทพร้อมจัดสไตล์
- **Charts / Visualization**: Chart.js / Recharts หรือ Canvas-based SVG Charts
- **Testing**: Vitest / Jest ร่วมกับ `fast-check` สำหรับ Property-Based Testing
- **Validation**: Zod
