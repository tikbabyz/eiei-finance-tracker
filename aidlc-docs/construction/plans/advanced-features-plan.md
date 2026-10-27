# แผนการพัฒนาโค้ด Unit 5: `advanced-features` (Code Generation Plan)
# PWA (Mobile Install), Recurring Transactions, High-Fidelity & Modern Interactions

## ลำดับขั้นตอนการพัฒนา (Execution Steps)

- [ ] **ขั้นตอนที่ 1 (Data Types & Zod Schemas)**:
  - สร้าง `src/types/recurringTransaction.ts` (Zod schemas สำหรับ `RecurringTransaction`, ความถี่ daily/weekly/monthly/yearly, วันที่เริ่ม/สิ้นสุด)
  - สร้าง `src/types/sensory.ts` (การตั้งค่าเสียง Web Audio, Haptic, 3D Tilt)

- [ ] **ขั้นตอนที่ 2 (Storage Repository & Processing Service)**:
  - สร้าง `src/services/storage/RecurringRepository.ts` (บันทึก/โหลดรายการประจำจาก LocalStorage พร้อม Memory fallback)
  - สร้าง `src/services/recurring/RecurringProcessor.ts` (ประมวลผลคำนวณรอบที่ถึงกำหนด สร้าง `Transaction` ให้อัตโนมัติแบบ Idempotent ป้องกันการบันทึกซ้ำ)

- [ ] **ขั้นตอนที่ 3 (Automated Unit Tests & PBT)**:
  - สร้าง `tests/unit/recurringProcessor.test.ts` (ทดสอบการสร้างรายการรายวัน/สัปดาห์/เดือน/ปี และการป้องกันรายการซ้ำ)
  - สร้าง `tests/pbt/recurring.property.test.ts` (Property-Based Test ตรวจสอบคุณสมบัติ Idempotency)

- [ ] **ขั้นตอนที่ 4 (High-Fidelity Sound Synthesizer & 3D Tilt)**:
  - สร้าง `src/services/sound/SoundSynthesizer.ts` (Web Audio API Synthesizer: Coin Drop Chime, Celebration Chord, Action Click และ Haptic Vibrate)
  - สร้าง `src/components/ui/TiltCard.tsx` (การ์ดมิติ 3D Parallax พร้อม Specular Highlight ตามองศาเมาส์/สัมผัส)
  - สร้าง `src/components/ui/ConfettiEffect.tsx` (เอฟเฟกต์พลุกระดาษและเหรียญทองลอยเมื่อหยอดเงินออม)

- [ ] **ขั้นตอนที่ 5 (PWA - Manifest & Service Worker)**:
  - สร้าง `src/app/manifest.ts` และ `public/manifest.json` (Web App Manifest สำหรับ Add to Home Screen)
  - สร้าง `public/sw.js` (Service Worker สำหรับแคช App Shell และใช้งานแบบออฟไลน์)
  - สร้าง `src/components/pwa/PwaInstaller.tsx` (ปุ่มและแบนเนอร์ติดตั้งแอปลงเครื่อง)
  - อัปเดต `src/app/layout.tsx` (เพิ่ม Meta tags, Apple Touch Icons, Theme Color และ PWA registration)

- [ ] **ขั้นตอนที่ 6 (FinanceContext & UI Integration)**:
  - อัปเดต `src/context/FinanceContext.tsx` (ติดตั้ง State ของ Recurring, Auto-process on app launch, Sensory settings)
  - สร้าง `src/components/recurring/RecurringManagerModal.tsx` (Modal จัดการรายการประจำ)
  - อัปเดต `src/components/transactions/TransactionsView.tsx` (เพิ่มปุ่มเปิดแผงรายการประจำ)
  - อัปเดต `src/components/budget/SavingsDepositModal.tsx` (ผูกเสียง Coin Chime, Haptic, และ Confetti เมื่อหยอดเงิน)
  - อัปเดต `src/components/dashboard/OverviewCard.tsx` (นำ `TiltCard` มาใช้เพื่อความสมจริงระดับ High-Fidelity)

- [ ] **ขั้นตอนที่ 7 (Verification & Audit)**:
  - รัน `npx tsc --noEmit` (0 errors)
  - รัน `npm test` (ทุก Test Suites ผ่าน 100%)
  - รัน `npm run build` (Next.js Production Build ผ่านสมบูรณ์)
  - อัปเดต `aidlc-docs/audit.md` และ `aidlc-docs/aidlc-state.md`
