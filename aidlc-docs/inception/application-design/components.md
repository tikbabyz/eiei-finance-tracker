# ข้อกำหนดส่วนประกอบของระบบ (Component Architecture)
# ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker)

---

## 1. ภาพรวมสถาปัตยกรรมระดับคอมโพเนนต์ (Component Architecture Overview)

ระบบถูกออกแบบตามสถาปัตยกรรมแบบ **Layered Client-First Architecture** ประกอบด้วย 4 เลเยอร์หลัก:
1. **Presentation Layer (UI Components)**: คอมโพเนนต์หน้าจอตามรูปแบบ Multi-Tab Navigation
2. **State & Orchestration Layer (Context & Custom Hooks)**: เลเยอร์ควบคุมสถานะและส่งต่อ Event
3. **Domain & Service Layer (Business Services)**: ประมวลผลตรรกะการคำนวณ, กรองข้อมูล และสร้างไฟล์ Excel
4. **Data Access Layer (Repository & Storage Engine)**: จัดการการอ่าน-เขียน LocalStorage พร้อม Versioning และ Backup/Restore

---

## 2. นิยามคอมโพเนนต์ส่วนติดต่อผู้ใช้ (UI Components Definition)

### 2.1 โครงสร้างเลย์เอาต์หลัก (Main Layout & Navigation)
- **`AppLayout`**: คอมโพเนนต์ครอบคลุมหน้าเว็บทั้งหมด มี Header แถบหัวเรื่องภาษาไทย, ปุ่มสลับธีม (Dark/Light Mode), และสถานะความจุพื้นที่จัดเก็บ
- **`TabNavigation`**: เมนูแท็บสลับหน้าจอ 4 แท็บหลัก:
  - แท็บ 1: **แดชบอร์ดสรุปภาพรวม (Dashboard Overview)**
  - แท็บ 2: **รายการรายรับ-รายจ่าย (Transactions)**
  - แท็บ 3: **จัดการหมวดหมู่ (Category Management)**
  - แท็บ 4: **ส่งออก Excel & สำรองข้อมูล (Export & Backup)**

### 2.2 คอมโพเนนต์แท็บที่ 1: แดชบอร์ดสรุปภาพรวม (Dashboard Tab)
- **`SummaryCards`**: แสดงการ์ดยอดรวม 3 ใบ (รายรับรวมสีเขียว, รายจ่ายรวมสีแดง, ยอดคงเหลือสุทธิสีน้ำเงิน/ม่วง) พร้อมตัวเลขแสดงผลภาษาไทย
- **`TimeFilterBar`**: แถบเลือกช่วงเวลา (ทั้งหมด, วันนี้, สัปดาห์นี้, เดือนนี้, ปีนี้, กำหนดช่วงวันเอง)
- **`SpendingDonutChart`**: กราฟโดนัทแสดงสัดส่วนค่าใช้จ่ายแยกตามหมวดหมู่ พร้อม Legend และ Tooltip
- **`IncomeExpenseBarChart`**: กราฟแท่งเปรียบเทียบแนวโน้มรายรับและรายจ่ายในแต่ละช่วงเวลา

### 2.3 คอมโพเนนต์แท็บที่ 2: รายการรายรับ-รายจ่าย (Transactions Tab)
- **`TransactionForm`**: ฟอร์มบันทึกรายการ (เลือกประเภทรายรับ/รายจ่าย, จำนวนเงิน, หมวดหมู่, วันที่, หมายเหตุ) พร้อม Zod Validation
- **`TransactionTable`**: ตารางแสดงรายการธุรกรรม รองรับการค้นหา (Search Bar), การกรองตามหมวดหมู่, และการแบ่งหน้า (Pagination)
- **`TransactionItemRow`**: แถวแสดงรายการ พร้อมปุ่มแก้ไข (Edit) และปุ่มลบ (Delete)
- **`ConfirmDeleteModal`**: กล่องยืนยันการลบรายการเพื่อความปลอดภัย

### 2.4 คอมโพเนนต์แท็บที่ 3: จัดการหมวดหมู่ (Categories Tab)
- **`CategoryList`**: ตารางรายการหมวดหมู่ทั้งหมด แยกหมวดหมู่รายรับและรายจ่าย แสดงไอคอน, สี, และจำนวนรายการที่ใช้งานหมวดนี้อยู่
- **`CategoryFormModal`**: ฟอร์มเพิ่ม/แก้ไขหมวดหมู่ (ชื่อหมวด, เลือกสีจาก Color Palette, เลือกไอคอน)
- **`CategoryDeleteGuardDialog`**: กล่องข้อความแจ้งเตือนและบล็อกการลบ หากหมวดหมู่นั้นยังมีธุรกรรมผูกอยู่

### 2.5 คอมโพเนนต์แท็บที่ 4: ส่งออก Excel & สำรองข้อมูล (Export & Settings Tab)
- **`ExcelExportCard`**: การ์ดกำหนดค่าและส่งออก Excel (เลือกส่งออกทั้งหมด หรือตามตัวกรองเดือน/ช่วงวันที่) พร้อมปุ่มดาวน์โหลดและสถานะ Loading
- **`BackupRestoreCard`**: การ์ดสำรองข้อมูล (ปุ่ม Export JSON Backup) และส่วนนำเข้าไฟล์สำรอง (File Upload Input สำหรับ Import JSON Restore) พร้อมสรุปข้อมูลก่อนกู้คืน
- **`StorageStatusIndicator`**: แสดงขนาดการใช้งาน LocalStorage และปุ่มล้างข้อมูลทั้งหมด (Factory Reset พร้อมการยืนยันรหัสผ่าน/ข้อความยืนยัน)

---

## 3. นิยาม Context & Custom Hooks Layer

- **`FinanceContext` & `FinanceProvider`**: Global React Context จัดการสถานะการทำงานทั้งหมดแบบซิงค์เรียลไทม์
- **`useTransactions()`**: Hook สำหรับ CRUD รายการธุรกรรม และการดึงรายการตามตัวกรอง
- **`useCategories()`**: Hook สำหรับ CRUD หมวดหมู่ และการตรวจสอบหมวดหมู่เริ่มต้น
- **`useAnalytics()`**: Hook สำหรับคำนวณยอดเงินคงเหลือ และจัดกลุ่มสถิติสำหรับสร้างกราฟ
- **`useExcelExport()`**: Hook สำหรับเรียกใช้งาน Excel Service ในการแปลงข้อมูลและดาวน์โหลดไฟล์ `.xlsx`
- **`useBackupRestore()`**: Hook สำหรับการ Export/Import ข้อมูล JSON และการตรวจสอบความถูกต้องของ Schema

---

## 4. นิยามเลเยอร์การให้บริการ (Service Layer Definition)

- **`StorageService`**: ทำหน้าที่สื่อสารกับ `window.localStorage` จัดการ Serializing/Deserializing, ตรวจจับ QuotaExceededError, และจัดการ Version Schema
- **`TransactionRepository`**: อินเทอร์เฟซและคลาสจัดการข้อมูลธุรกรรมในระดับพื้นที่จัดเก็บ
- **`CategoryRepository`**: อินเทอร์เฟซและคลาสจัดการข้อมูลหมวดหมู่
- **`AnalyticsEngine`**: ฟังก์ชัน Pure Function สำหรับคำนวณรายรับรวม, รายจ่ายรวม, ยอดสุทธิ และสัดส่วนหมวดหมู่
- **`ExcelExportService`**: บริการสร้างไฟล์ Excel `.xlsx` 2 ชีทผ่าน `exceljs`, จัดสไตล์ตาราง, ป้องกัน Formula Injection (`=`, `+`, `-`, `@`), และสั่งดาวน์โหลดไฟล์ผ่านเบราว์เซอร์
