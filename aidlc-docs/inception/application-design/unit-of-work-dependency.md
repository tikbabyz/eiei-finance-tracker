# ความสัมพันธ์และการพึ่งพาของหน่วยงาน (Unit of Work Dependencies)
# ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker) บน Next.js

---

## 1. เมทริกซ์การพึ่งพาระหว่างหน่วยงาน (Unit Dependency Matrix)

| Unit of Work | Depends On (พึ่งพา) | Provides To (ให้บริการแก่) | Execution Order (ลำดับ) |
|---|---|---|:---:|
| **Unit 1: `core-engine`** | ไม่มี (Zero Internal Dependencies; พึ่งพาเฉพาะ npm packages: `zod`, `exceljs`, `fast-check`) | `web-ui` (ส่งมอบ Data Types, Services, Repositories, Sanitizer) | 1 (สร้างก่อน) |
| **Unit 2: `web-ui`** | `core-engine` (เรียกใช้ Types, Zod Schemas, Services, Calculation Engine) | ผู้ใช้งานระบบ (End Users) | 2 (สร้างตามหลัง) |

---

## 2. ลำดับและขั้นตอนการดำเนินงานใน Construction Phase (Sequence of Execution)

```mermaid
flowchart TD
    subgraph U1["📦 Unit 1: core-engine"]
        U1_FD["Functional Design (Unit 1)"]
        U1_NFRA["NFR Requirements (Unit 1)"]
        U1_NFRD["NFR Design (Unit 1)"]
        U1_CG["Code Generation & PBT Tests (Unit 1)"]
        
        U1_FD --> U1_NFRA --> U1_NFRD --> U1_CG
    end

    subgraph U2["🖥️ Unit 2: web-ui"]
        U2_FD["Functional Design (Unit 2)"]
        U2_NFRA["NFR Requirements (Unit 2)"]
        U2_NFRD["NFR Design (Unit 2)"]
        U2_CG["Code Generation & UI Integration (Unit 2)"]
        
        U2_FD --> U2_NFRA --> U2_NFRD --> U2_CG
    end

    subgraph BT["🧪 Whole-System Build & Verification"]
        BUILD["Next.js Build (npm run build)"]
        TEST["Test Suite Execution (npm test)"]
    end

    U1_CG -->|Delivers Core Engine Artifacts| U2_FD
    U2_CG --> BUILD
    BUILD --> TEST
```

---

## 3. สัญญาส่วนต่อประสานระหว่างหน่วยงาน (Interface Contracts)

Unit 2 จะเรียกใช้งาน Unit 1 ผ่าน Public Exports ต่อไปนี้:
1. **Types & Schemas**:
   - `Transaction`, `Category`, `FinancialSummary`, `DateFilter`, `BackupData`
   - `TransactionSchema`, `CategorySchema`, `BackupDataSchema`
2. **Repositories & Storage**:
   - `TransactionRepository`, `CategoryRepository`, `StorageService`
3. **Calculation & Analytics**:
   - `AnalyticsEngine.calculateSummary(transactions)`
   - `AnalyticsEngine.calculateCategoryBreakdown(transactions, categories, type)`
   - `AnalyticsEngine.filterByDate(transactions, filter)`
4. **Excel Export**:
   - `ExcelExportService.exportToExcel(transactions, categories, options)`
5. **Backup & Restore**:
   - `BackupRestoreService.exportBackup(categories, transactions)`
   - `BackupRestoreService.validateBackupFile(fileContent)`
