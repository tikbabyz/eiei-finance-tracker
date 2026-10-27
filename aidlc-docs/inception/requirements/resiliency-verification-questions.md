# คำถามด้านความทนทานและความต่อเนื่องของระบบ (Resiliency Baseline Questions)

เนื่องจากคุณได้เลือกเปิดใช้งาน **Resiliency Baseline Extension** ตามแนวทาง AWS Well-Architected Framework กฎข้อบังคับระบุว่าต้องให้ผู้ใช้เป็นผู้กำหนดเป้าหมาย RTO/RPO, กลยุทธ์การกู้คืน (Disaster Recovery) และกระบวนการบริหารจัดการการเปลี่ยนแปลง เพื่อนำไปใช้เป็นข้อกำหนดในสถาปัตยกรรม

กรุณาตอบคำถามด้านล่างโดยพิมพ์ตัวอักษรของตัวเลือกที่คุณต้องการหลังแท็ก `[Answer]:`

---

## คำถามที่ 1: เป้าหมาย RTO/RPO และกลยุทธ์ Disaster Recovery (RESILIENCY-02)
เป้าหมายเวลาในการกู้คืนระบบ (RTO) และการยอมรับการสูญเสียข้อมูล (RPO) สำหรับระบบนี้เป็นอย่างไร?

A) Hours — กลยุทธ์ Backup & Restore (สำรองข้อมูลและกู้คืนเมื่อมีปัญหา เหมาะสำหรับระบบทั่วไป ค่าใช้จ่ายต่ำสุด)

B) 10s of minutes — กลยุทธ์ Pilot Light (ข้อมูลพร้อมใช้งาน บริการพร้อมขยายเมื่อเกิดปัญหา)

C) Minutes — กลยุทธ์ Warm Standby (ระบบสำรองทำงานที่กำลังการทำงานลดลง พร้อมสลับใช้งานทันที)

D) Near real-time — กลยุทธ์ Multi-site Active/Active (ระบบทำงานพร้อมกันหลายแห่ง รองรับภารกิจวิกฤต ศูนย์ข้อมูลไม่สะดุด)

E) N/A — เว็บแอปพลิเคชันฝั่ง Client พร้อมระบบสำรองและกู้คืนข้อมูลผ่านไฟล์ JSON Backup/Export ในตัว ไม่จำเป็นต้องใช้ Cross-region cloud DR

X) อื่นๆ (โปรดระบุรายละเอียดหลังแท็ก [Answer]: ด้านล่าง)

[Answer]: A

---

## คำถามที่ 2: กระบวนการจัดการการเปลี่ยนแปลง (Change Management Process - RESILIENCY-03)
ต้องการให้การเปลี่ยนแปลงในระดับ Production ได้รับการควบคุมอย่างไร?

A) ใช้งานกระบวนการจัดการการเปลี่ยนแปลงที่มีอยู่ขององค์กร (เช่น Jira, ServiceNow, CAB)

B) ยังไม่มีกระบวนการทางการ — ให้ AI-DLC นำเสนอกระบวนการแบบกระชับ (Lightweight: บันทึก Change record + Approval gates)

C) N/A — ได้รับการยกเว้นจากกระบวนการทางการ (โปรเจกต์ภายในเครื่อง/เครื่องมือส่วนบุคคล)

X) อื่นๆ (โปรดระบุรายละเอียดหลังแท็ก [Answer]: ด้านล่าง)

[Answer]: A

---

## คำถามที่ 3: เครื่องมือ CI/CD และการปรับใช้งาน (CI/CD and Deployment Tooling - RESILIENCY-04)
ต้องการใช้กระบวนการและเครื่องมือใดสำหรับ CI/CD และการ Deploy?

A) ใช้งาน CI/CD pipeline ที่มีอยู่ขององค์กร (เช่น GitHub Actions, GitLab CI)

B) ยังไม่มี Pipeline — ให้ AI-DLC จัดเตรียม CI/CD workflow พื้นฐาน (เช่น GitHub Actions / Vercel deployment)

C) เน้นการพัฒนาและรันภายในเครื่องเป็นหลัก (Local development ผ่าน npm run dev / npm run build)

X) อื่นๆ (โปรดระบุรายละเอียดหลังแท็ก [Answer]: ด้านล่าง)

[Answer]: C

---

## คำถามที่ 4: กลไกการย้อนกลับเมื่อมีปัญหา (Rollback Mechanism - RESILIENCY-04)
หากการอัปเดตเวอร์ชันใหม่เกิดข้อผิดพลาด ต้องการให้มีกลไกย้อนกลับ (Rollback) อย่างไร?

A) ย้อนกลับไปยังเวอร์ชัน Git commit หรือ release ก่อนหน้า (Version-pinned redeploy)

B) Blue/Green deployment สลับกลับไปยัง Environment เดิมทันที

C) กลไก Migration Rollback และ Version Migration บน LocalStorage ในเบราว์เซอร์

X) อื่นๆ (โปรดระบุรายละเอียดหลังแท็ก [Answer]: ด้านล่าง)

[Answer]: A

---

## คำถามที่ 5: โทโปโลยีระดับภูมิภาค (Regional Topology - RESILIENCY-08)
ความต้องการด้านโครงสร้างพื้นฐานระดับภูมิภาคเป็นอย่างไร?

A) Single-region / Client-side Single Host (เพียงพอสำหรับเว็บแอปพลิเคชันที่รันบนเบราว์เซอร์ของผู้ใช้)

B) Multi-region active-passive (สำรองข้ามภูมิภาค)

C) Multi-region active-active (ทำงานพร้อมกันหลายภูมิภาค)

X) อื่นๆ (โปรดระบุรายละเอียดหลังแท็ก [Answer]: ด้านล่าง)

[Answer]: A
