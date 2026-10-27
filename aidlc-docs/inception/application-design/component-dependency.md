# ความสัมพันธ์และการพึ่งพาของส่วนประกอบ (Component Dependencies & Relationships)
# ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker)

---

## 1. เมทริกซ์การพึ่งพาของส่วนประกอบ (Component Dependency Matrix)

| ส่วนประกอบ / โมดูล | เลเยอร์ (Layer) | พึ่งพาโมดูลใดบ้าง (Depends On) | ถูกเรียกใช้งานโดย (Used By) |
|---|---|---|---|
| **`StorageService`** | Data Access | `window.localStorage` | `TransactionRepository`, `CategoryRepository` |
| **`TransactionRepository`** | Data Access | `StorageService`, Data Models | `FinanceContext` / `useTransactions` |
| **`CategoryRepository`** | Data Access | `StorageService`, Default Categories | `FinanceContext` / `useCategories` |
| **`AnalyticsEngine`** | Domain / Service | Data Models (Pure Functions) | `useAnalytics`, `ExcelExportService` |
| **`ExcelExportService`** | Domain / Service | `exceljs`, `AnalyticsEngine`, Sanitize Helper | `useExcelExport` / `ExcelExportCard` |
| **`BackupRestoreService`**| Domain / Service | Zod Schema, Data Models | `useBackupRestore` / `BackupRestoreCard` |
| **`FinanceContext`** | State Management | All Repositories & Services | All Custom Hooks |
| **`TabNavigation`** | UI Presentation | Theme / Layout State | `AppLayout` |
| **`DashboardTab`** | UI Presentation | `SummaryCards`, `SpendingDonutChart`, `TimeFilterBar` | `AppLayout` |
| **`TransactionsTab`** | UI Presentation | `TransactionForm`, `TransactionTable`, `ConfirmDeleteModal` | `AppLayout` |
| **`CategoriesTab`** | UI Presentation | `CategoryList`, `CategoryFormModal` | `AppLayout` |
| **`ExportTab`** | UI Presentation | `ExcelExportCard`, `BackupRestoreCard`, `StorageStatusIndicator` | `AppLayout` |

---

## 2. แผนภาพการไหลของข้อมูล (Data Flow Diagram)

```mermaid
flowchart TD
    subgraph UI["🖥️ UI Presentation Layer (Multi-Tab)"]
        Tab1["Dashboard Tab<br/>(Summary Cards & Charts)"]
        Tab2["Transactions Tab<br/>(Form & Data Table)"]
        Tab3["Categories Tab<br/>(List & Management Modal)"]
        Tab4["Export & Settings Tab<br/>(Excel Export & Backup)"]
    end

    subgraph STATE["⚙️ State Management Layer"]
        FC["FinanceContext & Provider"]
        Hooks["Custom Hooks<br/>(useTransactions, useCategories, useAnalytics)"]
    end

    subgraph DOMAIN["🧠 Domain & Services Layer"]
        AE["AnalyticsEngine<br/>(Financial Calculations)"]
        EE["ExcelExportService<br/>(2-Sheet .xlsx Builder)"]
        BR["BackupRestoreService<br/>(JSON Import/Export)"]
    end

    subgraph DATA["💾 Data Access Layer"]
        TR["TransactionRepository"]
        CR["CategoryRepository"]
        SS["StorageService<br/>(Schema & Quota Protection)"]
        LS[("Browser LocalStorage")]
    end

    Tab1 --> Hooks
    Tab2 --> Hooks
    Tab3 --> Hooks
    Tab4 --> Hooks

    Hooks --> FC
    FC --> TR
    FC --> CR
    FC --> AE
    FC --> EE
    FC --> BR

    TR --> SS
    CR --> SS
    SS --> LS
```

---

## 3. รูปแบบการสื่อสารระหว่างส่วนประกอบ (Communication Patterns)

1. **Unidirectional Data Flow (การไหลของข้อมูลทางเดียว)**:
   - ข้อมูลไหลลงจาก `FinanceProvider` สู่คอมโพเนนต์ผ่าน Custom Hooks
   - การเปลี่ยนแปลงข้อมูลทำผ่าน Action Methods ที่เปิดให้เรียกใน Context (เช่น `addTransaction`, `deleteTransaction`)
2. **Decoupled Business Logic (แยกตรรกะทางธุรกิจออกจาก UI)**:
   - การคำนวณทางการเงินและการจัดกลุ่มข้อมูลอยู่ใน `AnalyticsEngine` ซึ่งเป็น Pure Functions ไม่ผูกติดกับ React Lifecycle
   - การสร้างไฟล์ Excel และการจัดการชีททำงานใน `ExcelExportService` ทำให้สามารถทดสอบ (Unit Test & PBT) ได้อย่างง่ายดายโดยไม่ต้อง Render UI
3. **Storage Resilience & Isolation**:
   - ไม่มี UI คอมโพเนนต์ใดติดต่อกับ `localStorage` โดยตรง ทุกการเข้าถึงต้องผ่าน `StorageService` เพื่อให้มีจุดตรวจจับ Error และจัดการ Fallback รวมศูนย์อยู่ที่เดียว
