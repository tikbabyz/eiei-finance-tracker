# เอกสารโครงสร้างคอมโพเนนต์ส่วนติดต่อผู้ใช้ (Frontend Components Specification)
# Unit 2: `web-ui` - ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker)

เอกสารนี้ระบุโครงสร้างคอมโพเนนต์ (Component Hierarchy), Props, State, ปฏิสัมพันธ์ของผู้ใช้ (User Interactions) และจุดเชื่อมต่อกับ Unit 1 (`core-engine`)

---

## 1. ลำดับชั้นคอมโพเนนต์ (Component Hierarchy)

```
RootLayout (`src/app/layout.tsx`)
  |
  +-- FinanceProvider (`src/context/FinanceContext.tsx`)
        |
        +-- AppContainer (`src/app/page.tsx`)
              |
              +-- AppHeader (`src/components/layout/AppHeader.tsx`)
              |     +-- BrandTitle & Logo
              |     +-- StorageQuickBadge
              |     +-- ThemeToggle (Light / Dark)
              |
              +-- TabNavigation (`src/components/layout/TabNavigation.tsx`)
              |     +-- TabButton: 📊 ภาพรวม (Dashboard)
              |     +-- TabButton: 📝 บันทึกรายการ (Transactions)
              |     +-- TabButton: 🏷️ จัดการหมวดหมู่ (Categories)
              |     +-- TabButton: 📥 ส่งออกและตั้งค่า (Export & Settings)
              |
              +-- [TAB 1: DashboardView] (`src/components/dashboard/DashboardView.tsx`)
              |     +-- SummaryCards (Total Income, Total Expense, Net Balance)
              |     +-- TimeFilterBar (Today, Week, Month, Year, All, Custom)
              |     +-- SpendingDonutChart (Interactive SVG Donut & Legend)
              |     +-- IncomeExpenseBarChart (Comparative SVG Bar Chart)
              |     +-- RecentTransactionsCard (Last 5 transactions)
              |
              +-- [TAB 2: TransactionsView] (`src/components/transactions/TransactionsView.tsx`)
              |     +-- TransactionForm (Income/Expense Switch, Amount, Date, Category, Desc)
              |     +-- TransactionFilterBar (Search input, Category filter, Type filter)
              |     +-- TransactionTable (Sortable columns, Category badges, Action buttons)
              |     +-- ConfirmDeleteModal (Confirmation before delete)
              |     +-- EditTransactionModal (Edit transaction form)
              |
              +-- [TAB 3: CategoriesView] (`src/components/categories/CategoriesView.tsx`)
              |     +-- CategoryTypeFilter (All, Expense, Income)
              |     +-- CategoryList (Cards with icon, color badge, linked count, actions)
              |     +-- CategoryFormModal (Create / Edit category with color & icon picker)
              |     +-- CategoryDeleteGuardDialog (US-09: Explanatory block dialog)
              |
              +-- [TAB 4: ExportSettingsView] (`src/components/export/ExportSettingsView.tsx`)
              |     +-- ExcelExportCard (Period selector, Preview count, Download button)
              |     +-- BackupRestoreCard (JSON Export button, File upload dropzone)
              |     +-- StorageStatusCard (Usage stats, Transaction count, Reset defaults)
              |
              +-- ToastContainer (`src/components/ui/ToastContainer.tsx`)
```

---

## 2. รายละเอียดคอมโพเนนต์หลัก (Detailed Component Specifications)

### 2.1 โครงสร้างเลย์เอาต์และการนำทาง (Layout & Navigation)

#### `AppHeader`
- **หน้าที่**: แสดงโลโก้ ชื่อระบบ สถานะพื้นที่จัดเก็บ และปุ่มสลับธีม (Light / Dark)
- **Props**: `{ theme: 'light' | 'dark', onToggleTheme: () => void }`
- **ปุ่มและองค์ประกอบ**:
  - `data-testid="header-theme-toggle"`: สลับโหมดสีสว่าง/มืด
  - `data-testid="header-storage-badge"`: แสดงจำนวนรายการที่บันทึกอยู่ในระบบ

#### `TabNavigation`
- **หน้าที่**: นำทางสลับ 4 แท็บเมนูหลักด้วยแอนิเมชันแถบเลื่อนแบบ Smooth Transition
- **Props**: `{ activeTab: TabType, onSelectTab: (tab: TabType) => void }`
- **แท็บ**:
  - `dashboard`: 📊 ภาพรวมการเงิน
  - `transactions`: 📝 รายการธุรกรรม
  - `categories`: 🏷️ จัดการหมวดหมู่
  - `export`: 📥 ส่งออกและตั้งค่า

---

### 2.2 แท็บที่ 1: ภาพรวมการเงิน (Dashboard Tab)

#### `SummaryCards`
- **หน้าที่**: แสดงตัวเลขภาพรวม 3 กล่อง ได้แก่ รายรับรวม (เขียว), รายจ่ายรวม (แดง), และยอดคงเหลือสุทธิ (น้ำเงิน/ส้ม)
- **Props**: `{ summary: FinancialSummary }`
- **การจัดสไตล์**: ใช้ Glassmorphism Card, ตัวเลขฟอนต์ใหญ่คมชัด และไอคอนประกอบ

#### `TimeFilterBar`
- **หน้าที่**: สลับช่วงเวลาสำหรับการวิเคราะห์ผล
- **Props**: `{ filter: TransactionFilter, onFilterChange: (newFilter: TransactionFilter) => void }`
- **ปุ่มตัวเลือก**: วันนี้, สัปดาห์นี้, เดือนนี้, ปีนี้, ทั้งหมด, กำหนดเอง (มี Date Picker Popover)

#### `SpendingDonutChart`
- **หน้าที่**: แสดงสัดส่วนค่าใช้จ่ายแยกตามหมวดหมู่ในรูปแบบ SVG Donut Chart พร้อมข้อความกำกับตรงกลาง (Total Expense) และ Legend แถบสีด้านข้าง
- **Props**: `{ breakdown: CategoryBreakdownItem[] }`
- **ปฏิสัมพันธ์**: Hover ส่วนโค้งเพื่อดูยอดเงินและร้อยละของหมวดหมู่นั้น

#### `IncomeExpenseBarChart`
- **หน้าที่**: แสดงแท่งกราฟ SVG เปรียบเทียบสัดส่วนระหว่างรายรับรวมและรายจ่ายรวม
- **Props**: `{ totalIncome: number, totalExpense: number }`

---

### 2.3 แท็บที่ 2: รายการธุรกรรม (Transactions Tab)

#### `TransactionForm`
- **หน้าที่**: ฟอร์มบันทึกรายการรายรับหรือรายจ่ายใหม่
- **Props**: `{ categories: Category[], onSubmit: (dto: CreateTransactionDTO) => Promise<boolean> }`
- **ฟิลด์ข้อมูล**:
  - **Type Selector**: ปุ่มสลับ "รายจ่าย" (แดง) และ "รายรับ" (เขียว)
  - **Amount Input**: ช่องกรอกจำนวนเงิน (รับทศนิยม 2 ตำแหน่ง, มีเครื่องหมาย ฿ กำกับ)
  - **Date Input**: วันที่ทำรายการ (Default: วันปัจจุบัน)
  - **Category Select**: Dropdown แสดงหมวดหมู่ที่ตรงกับประเภทธุรกรรม พร้อมสีและไอคอน
  - **Description Input**: คำอธิบายหรือบันทึกช่วยจำ (ความยาวไม่เกิน 255 ตัวอักษร)
  - **Submit Button**: ปุ่มบันทึกรายการ (`data-testid="transaction-submit-button"`)

#### `TransactionTable`
- **หน้าที่**: ตารางแสดงรายการธุรกรรมที่ผ่านการกรอง พร้อมปุ่มแก้ไขและลบ
- **Props**: `{ transactions: Transaction[], categories: Category[], onEdit: (t: Transaction) => void, onDelete: (id: string) => void }`
- **คอลัมน์**: วันที่, ประเภท, หมวดหมู่, คำอธิบาย, จำนวนเงิน (บาท), การจัดการ (ปุ่มแก้ไข/ลบ)

#### `ConfirmDeleteModal`
- **หน้าที่**: กล่องข้อความยืนยันก่อนลบรายการ ป้องกันการเผลอกดลบโดยไม่ตั้งใจ
- **Props**: `{ isOpen: boolean, transaction: Transaction | null, onConfirm: () => void, onCancel: () => void }`

---

### 2.4 แท็บที่ 3: จัดการหมวดหมู่ (Categories Tab)

#### `CategoryList`
- **หน้าที่**: แสดงรายการหมวดหมู่ทั้งหมดในระบบ จัดกลุ่มตามประเภท รายรับ และ รายจ่าย
- **Props**: `{ categories: Category[], transactions: Transaction[], onEdit: (c: Category) => void, onDelete: (c: Category) => void }`
- **การแสดงผลแต่ละการ์ด**:
  - ไอคอนประจำหมวดหมู่ในวงกลมสี
  - ชื่อหมวดหมู่
  - ป้ายกำกับ "ระบบ" (System Badge) หากเป็นหมวดหมู่ตั้งต้น
  - จำนวนรายการธุรกรรมที่ผูกอยู่ (เช่น "ผูกอยู่ 15 รายการ")
  - ปุ่มแก้ไข (สี/ไอคอน) และปุ่มลบ (แสดงเฉพาะหมวดหมู่ที่ผู้ใช้สร้างเอง)

#### `CategoryFormModal`
- **หน้าที่**: สร้างหมวดหมู่ใหม่ หรือแก้ไขหมวดหมู่เดิม
- **Props**: `{ isOpen: boolean, initialData?: Category | null, onSubmit: (dto: CreateCategoryDTO) => void, onClose: () => void }`
- **ฟิลด์ข้อมูล**:
  - ชื่อหมวดหมู่ (ไม่ซ้ำในประเภทเดียวกัน)
  - ประเภท (รายรับ / รายจ่าย)
  - Color Palette Picker: เลือกสีจากชุดสีทันสมัย 12 สี
  - Icon Selector: เลือกไอคอนจากชุด Lucide Icons 16 แบบ

#### `CategoryDeleteGuardDialog` (US-09)
- **หน้าที่**: แสดงกล่องเตือนสีส้ม/แดงเมื่อผู้ใช้พยายามลบหมวดหมู่ที่ยังมีรายการธุรกรรมผูกอยู่
- **Props**: `{ isOpen: boolean, categoryName: string, linkedCount: number, onClose: () => void }`
- **เนื้อหาการแจ้งเตือน**: ระบุชัดเจนว่า *"ไม่สามารถลบหมวดหมู่ [ชื่อ] ได้ เนื่องจากมีรายการที่ใช้งานอยู่จำนวน [N] รายการ กรุณาลบหรือเปลี่ยนหมวดหมู่ของรายการเหล่านั้นในแท็บบันทึกรายการก่อน"* พร้อมปุ่มเข้าใจแล้ว

---

### 2.5 แท็บที่ 4: ส่งออกและตั้งค่า (Export & Settings Tab)

#### `ExcelExportCard` (US-10, US-11)
- **หน้าที่**: จัดการส่งออกไฟล์สเปรดชีต Excel 2 ชีท (.xlsx)
- **องค์ประกอบ**:
  - Dropdown เลือกช่วงเวลาที่ต้องการส่งออก (เดือนนี้, ปีนี้, ทั้งหมด, หรือตามตัวกรองปัจจุบัน)
  - ป้ายสรุปจำนวนรายการที่จะถูกส่งออก (เช่น "รายรับ 12 รายการ, รายจ่าย 45 รายการ")
  - ปุ่ม "ดาวน์โหลดรายงาน Excel (.xlsx)" (`data-testid="excel-download-button"`) พร้อมแอนิเมชัน Loading ระหว่างสร้างไฟล์

#### `BackupRestoreCard` (US-12)
- **หน้าที่**: สำรองและกู้คืนฐานข้อมูลในรูปแบบไฟล์ JSON
- **องค์ประกอบ**:
  - ปุ่ม "ดาวน์โหลดไฟล์สำรองข้อมูล (JSON)"
  - Drag & Drop Zone สำหรับอัปโหลดไฟล์ JSON พร้อมตรวจสอบความถูกต้องของสกีมาทันที

#### `StorageStatusCard` (US-14)
- **หน้าที่**: แสดงการใช้งานหน่วยความจำ LocalStorage, จำนวนรายการสะสม, และปุ่มล้างข้อมูล/รีเซ็ตกลับเป็นค่าเริ่มต้น
