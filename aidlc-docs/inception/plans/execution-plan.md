# แผนการดำเนินงานของระบบ (Execution Plan)
# ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker) บน Next.js

---

## 1. บทสรุปการวิเคราะห์ขอบเขตและความเสี่ยง (Scope & Risk Assessment)

### 1.1 การประเมินผลกระทบของการเปลี่ยนแปลง (Change Impact Assessment)
- **User-Facing Changes**: Yes — พัฒนาเว็บอินเทอร์เฟซใหม่ทั้งหมด รองรับภาษาไทย 100%, มีแดชบอร์ดสรุปยอด, กราฟวิเคราะห์, ตารางบันทึกรายการ, ระบบจัดการหมวดหมู่ และการดาวน์โหลดไฟล์ Excel
- **Structural Changes**: Yes — ออกแบบโครงสร้างสถาปัตยกรรม Next.js App Router แบบ Client-first พร้อม Service Layer แยกอิสระ
- **Data Model Changes**: Yes — กำหนด Data Schema สำหรับ Transaction, Category, Financial Summary และ Backup Data พร้อมการตรวจสอบด้วย Zod
- **API / Interface Changes**: Yes — กำหนด Interface สำหรับ LocalStorage Repository, Calculation Engine, และ Excel Generator Service
- **NFR Impact**: High — มีการบังคับใช้ Security Baseline (Formula Injection, Security Headers), Resiliency Baseline (Backup & Restore RTO/RPO), และ Property-Based Testing (fast-check)

### 1.2 การประเมินระดับความเสี่ยง (Risk Assessment)
- **ระดับความเสี่ยง (Risk Level)**: Low to Moderate (เป็นแอปพลิเคชัน Standalone Client-Side ที่ไม่มี External Database Dependency แต่มีความซับซ้อนในตรรกะคำนวณและการจัดรูปแบบไฟล์ Excel 2 ชีท)
- **ความซับซ้อนในการ Rollback**: Easy (ควบคุมเวอร์ชันด้วย Git commit และสำรองข้อมูลผ่านไฟล์ JSON)
- **ความซับซ้อนในการทดสอบ**: Moderate (ต้องทดสอบทั้ง Unit Test, Invariant Property-Based Test และความถูกต้องของโครงสร้างไฟล์ Excel)

---

## 2. แผนภาพแสดงกระบวนการทำงาน (Workflow Visualization)

```mermaid
flowchart TD
    Start(["Start Request"])
    
    subgraph INCEPTION["🔵 INCEPTION PHASE"]
        WD["Workspace Detection<br/><b>COMPLETED</b>"]
        RE["Reverse Engineering<br/><b>SKIPPED</b>"]
        RA["Requirements Analysis<br/><b>COMPLETED</b>"]
        US["User Stories<br/><b>COMPLETED</b>"]
        WP["Workflow Planning<br/><b>COMPLETED</b>"]
        AD["Application Design<br/><b>EXECUTE</b>"]
        UG["Units Generation<br/><b>EXECUTE</b>"]
    end
    
    subgraph CONSTRUCTION["🟢 CONSTRUCTION PHASE"]
        FD["Functional Design<br/><b>EXECUTE</b>"]
        NFRA["NFR Requirements<br/><b>EXECUTE</b>"]
        NFRD["NFR Design<br/><b>EXECUTE</b>"]
        ID["Infrastructure Design<br/><b>SKIPPED</b>"]
        CG["Code Generation<br/><b>EXECUTE</b>"]
        BT["Build and Test<br/><b>EXECUTE</b>"]
    end
    
    subgraph OPERATIONS["🟡 OPERATIONS PHASE"]
        OPS["Operations<br/><b>PLACEHOLDER</b>"]
    end
    
    Start --> WD
    WD --> RA
    RA --> US
    US --> WP
    WP --> AD
    AD --> UG
    UG --> FD
    FD --> NFRA
    NFRA --> NFRD
    NFRD --> CG
    CG --> BT
    BT --> End(["Complete"])

    style WD fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style RA fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style US fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style WP fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style AD fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style UG fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style FD fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style NFRA fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style NFRD fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style ID fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style RE fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style CG fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style BT fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style OPS fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style Start fill:#CE93D8,stroke:#6A1B9A,stroke-width:3px,color:#000
    style End fill:#CE93D8,stroke:#6A1B9A,stroke-width:3px,color:#000

    linkStyle default stroke:#333,stroke-width:2px
```

### รูปแบบข้อความสำรอง (Text Alternative)
```text
Phase 1: INCEPTION
- Workspace Detection: COMPLETED (Greenfield detected)
- Reverse Engineering: SKIPPED (No existing code)
- Requirements Analysis: COMPLETED (requirements.md created)
- User Stories: COMPLETED (stories.md & personas.md created)
- Workflow Planning: COMPLETED (execution-plan.md created)
- Application Design: EXECUTE (Component hierarchy & Service architecture)
- Units Generation: EXECUTE (Decomposition into work units)

Phase 2: CONSTRUCTION (Per-Unit Loop)
- Functional Design: EXECUTE (Detailed data schemas, calculation rules, Excel layout)
- NFR Requirements: EXECUTE (Security, Resiliency, PBT constraints)
- NFR Design: EXECUTE (Sanitization, LocalStorage fallback, PBT generators)
- Infrastructure Design: SKIPPED (Client-side app running locally, no cloud resources to provision)
- Code Generation: EXECUTE (Next.js components, hooks, services, styles)
- Build and Test: EXECUTE (Build validation, Vitest test suites, fast-check PBT)

Phase 3: OPERATIONS
- Operations: PLACEHOLDER (Future cloud hosting / deployment)
```

---

## 3. รายละเอียดการตัดสินใจในแต่ละขั้นตอน (Phases to Execute)

### 🔵 INCEPTION PHASE
- [x] **Workspace Detection (COMPLETED)**: ตรวจสอบและระบุโปรเจกต์ใหม่ (Greenfield)
- [x] **Reverse Engineering (SKIPPED)**: ข้ามเนื่องจากเป็นโปรเจกต์ใหม่ ไม่มีโค้ดเดิม
- [x] **Requirements Analysis (COMPLETED)**: วิเคราะห์ความต้องการและเปิดใช้งาน Extensions
- [x] **User Stories (COMPLETED)**: จัดทำ 14 User Stories พร้อม Acceptance Criteria แบบ Gherkin
- [x] **Workflow Planning (COMPLETED)**: จัดทำแผนการดำเนินงาน
- [ ] **Application Design (EXECUTE)**:
  - *เหตุผลที่ต้องทำ*: จำเป็นต้องออกแบบ Service Layer, Data Models, State Management และ Component Architecture ของระบบ Next.js ก่อนเริ่มเขียนโค้ด
- [ ] **Units Generation (EXECUTE)**:
  - *เหตุผลที่ต้องทำ*: แบ่งขอบเขตงานออกเป็นหน่วยย่อยที่มีความชัดเจน เพื่อให้การออกแบบเชิงฟังก์ชันและการสร้างโค้ดเป็นไปอย่างมีระบบ

### 🟢 CONSTRUCTION PHASE
- [ ] **Functional Design (EXECUTE)**:
  - *เหตุผลที่ต้องทำ*: ออกแบบตรรกะการคำนวณทางการเงิน, รูปแบบชีท Excel 2 ชีท, และคุณสมบัติสำหรับ PBT
- [ ] **NFR Requirements (EXECUTE)**:
  - *เหตุผลที่ต้องทำ*: กำหนดกรอบเทคโนโลยีและเงื่อนไข NFR ตาม Security, Resiliency, และ PBT
- [ ] **NFR Design (EXECUTE)**:
  - *เหตุผลที่ต้องทำ*: ออกแบบกลไกความปลอดภัย (Escape Formula), จัดการ Error/Quota ของ LocalStorage และกำหนด Generator สำหรับ PBT
- [ ] **Infrastructure Design (SKIPPED)**:
  - *เหตุผลที่ข้าม*: เป็นเว็บแอปพลิเคชัน Next.js ที่รันฝั่ง Client ในเครื่องผู้ใช้ (Local execution ตามที่ผู้ใช้เลือกในคำถาม Resiliency) จึงไม่มี Infrastructure Cloud ให้ต้อง Provision
- [ ] **Code Generation (EXECUTE - ALWAYS)**:
  - *เหตุผลที่ต้องทำ*: วางแผนและสร้างโค้ด Next.js, TypeScript, CSS, และ Service Modules
- [ ] **Build and Test (EXECUTE - ALWAYS)**:
  - *เหตุผลที่ต้องทำ*: ตรวจสอบการ Build (`npm run build`) และรันชุดทดสอบ Vitest + fast-check ให้ผ่าน 100%

### 🟡 OPERATIONS PHASE
- [ ] **Operations (PLACEHOLDER)**:
  - *เหตุผล*: รองรับการต่อยอดในอนาคต เช่น การ Deploy สู่ Vercel หรือ Cloud

---

## 4. เป้าหมายความสำเร็จ (Success Criteria)
1. **ครบถ้วนตามความต้องการ**: บันทึก แก้ไข ลบ รายรับ-รายจ่าย กรองวันที่ สรุปยอดคงเหลือ กราฟสัดส่วน และจัดการหมวดหมู่ได้สมบูรณ์
2. **Export Excel 2 ชีท**: ส่งออกเป็นไฟล์ `.xlsx` ที่มี 2 ชีทตามที่ระบุ พร้อมจัดรูปแบบตาราง สี และตัวเลขทางการเงินอย่างประณีต
3. **ป้องกัน Formula Injection**: ข้อความใน Excel ที่ขึ้นต้นด้วย `=`, `+`, `-`, `@` ถูก Escape อย่างปลอดภัย
4. **Resiliency & Backup**: สามารถสำรองข้อมูล (JSON Backup) และกู้คืนได้ครบถ้วน 100%
5. **ทดสอบผ่านทุกระดับ**: มี Unit Tests และ Property-Based Tests ครอบคลุม Invariants และ Round-trip ทั้งหมด
