# เอกสารรูปแบบการออกแบบสถาปัตยกรรม UI (UI NFR Design Patterns)
# Unit 2: `web-ui` - ระบบเว็บรายรับ-รายจ่าย (Income & Expense Tracker)

เอกสารนี้ระบุรูปแบบการออกแบบเชิงเทคนิค (Technical Design Patterns), สถาปัตยกรรมโทเค็นของระบบสไตล์ (Design Tokens), และอัลกอริทึมเรขาคณิตสำหรับกราฟิก SVG ของ Unit 2 (`web-ui`)

---

## 1. สถาปัตยกรรมโทเค็นและระบบธีม (Design Tokens Architecture)

ใช้ CSS Custom Properties เพื่อให้สามารถสลับธีมระหว่าง Light Mode และ Dark Mode ได้ในทันทีโดยไม่ต้องโหลดหน้าซ้ำ:

```css
/* โหมดสว่าง (Light Theme Tokens) */
:root {
  --bg-app: #f8fafc;
  --bg-surface: rgba(255, 255, 255, 0.85);
  --bg-card: rgba(255, 255, 255, 0.95);
  --border-subtle: rgba(226, 232, 240, 0.8);
  --border-focus: #6366f1;

  --text-primary: #0f172a;
  --text-secondary: #475569;
  --text-muted: #94a3b8;

  --color-primary: #6366f1;
  --color-primary-hover: #4f46e5;
  --color-income: #10b981;
  --color-income-bg: #ecfdf5;
  --color-expense: #ef4444;
  --color-expense-bg: #fef2f2;
  --color-balance: #0ea5e9;

  --shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1);
  --shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -4px rgba(0, 0, 0, 0.1);
  --backdrop-blur: blur(12px);
}

/* โหมดมืด (Dark Theme Tokens) */
.dark, [data-theme="dark"] {
  --bg-app: #0b0f19;
  --bg-surface: rgba(15, 23, 42, 0.8);
  --bg-card: rgba(30, 41, 59, 0.7);
  --border-subtle: rgba(51, 65, 85, 0.7);
  --border-focus: #818cf8;

  --text-primary: #f8fafc;
  --text-secondary: #cbd5e1;
  --text-muted: #64748b;

  --color-primary: #818cf8;
  --color-primary-hover: #6366f1;
  --color-income: #34d399;
  --color-income-bg: rgba(6, 78, 59, 0.3);
  --color-expense: #f87171;
  --color-expense-bg: rgba(127, 29, 29, 0.3);
  --color-balance: #38bdf8;

  --shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.3);
  --shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.4), 0 2px 4px -2px rgba(0, 0, 0, 0.3);
  --shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.5), 0 4px 6px -4px rgba(0, 0, 0, 0.4);
}
```

---

## 2. อัลกอริทึมเรขาคณิตของ Custom SVG Donut Chart (Mathematical Arc Geometry)

เพื่อสร้าง Donut Chart ที่คมชัดและมีขนาดกะทัดรัดโดยไม่พึ่งพา External Library:

```
                  (0, -R) 
                     |
       (-R, 0) ------+------ (R, 0)
                     |
                  (0, R)
```

### 2.1 ฟังก์ชันแปลงพิกัดเชิงขั้ว (Polar to Cartesian)
$$\theta = \left(\text{angleInDegrees} - 90\right) \times \frac{\pi}{180}$$
$$x = \text{centerX} + \text{radius} \times \cos(\theta)$$
$$y = \text{centerY} + \text{radius} \times \sin(\theta)$$

### 2.2 ฟังก์ชันสร้าง Path วงแหวน (Donut Segment Path)
สำหรับแต่ละหมวดหมู่ที่มีสัดส่วน $\Delta \theta$:
1. คำนวณพิกัดขอบนอก: จุดเริ่มต้น $(x_1, y_1)$ และจุดสิ้นสุด $(x_2, y_2)$
2. คำนวณพิกัดขอบใน: $(x_3, y_3)$ และ $(x_4, y_4)$
3. สร้างคำสั่ง SVG Path:
   $$\text{d} = \text{"M } x_1 \text{ } y_1 \text{ A } R \text{ } R \text{ 0 } \text{largeArcFlag } 1 \text{ } x_2 \text{ } y_2 \text{ L } x_3 \text{ } y_3 \text{ A } r \text{ } r \text{ 0 } \text{largeArcFlag } 0 \text{ } x_4 \text{ } y_4 \text{ Z"}$$

---

## 3. รูปแบบการจัดการ Modal และ Focus Trap (Dialog Overlay Pattern)

1. **Backdrop Blur & Dimming**: ใช้ `position: fixed; inset: 0; background: rgba(0,0,0,0.5); backdrop-filter: blur(4px);`
2. **Entrance Animation**: 
   ```css
   @keyframes modalScaleIn {
     from { opacity: 0; transform: scale(0.95) translateY(8px); }
     to { opacity: 1; transform: scale(1) translateY(0); }
   }
   ```
3. **Accessibility**: ดักจับปุ่ม `Escape` เพื่อปิด Modal และป้องกันการเลื่อนหน้าหลัง Modal (Body Scroll Lock)

---

## 4. รูปแบบคิวข้อความแจ้งเตือน (Toast Notification Queue Pattern)

- ใช้ State Array `toasts: ToastMessage[]` ใน Context
- จัดวางแบบ Fixed ที่มุมบนขวา (`top: 1rem; right: 1rem; z-index: 9999;`)
- มีตัวตั้งเวลา `setTimeout` ลบข้อความออกอัตโนมัติเมื่อครบ 3,500ms
- การซ้อนการ์ด Toast ใช้ Slide-in-from-right animation:
  ```css
  @keyframes toastSlideIn {
    from { transform: translateX(100%); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
  }
  ```

---

## 5. รูปแบบการป้องกัน Hydration Mismatch (Client-Mount Guard Pattern)

เพื่อป้องกันปัญหา Next.js SSR Hydration Error เนื่องจาก LocalStorage และ Theme มีอยู่ในเบราว์เซอร์เท่านั้น:
- คอมโพเนนต์ `AppContainer` และ `FinanceProvider` จะใช้ Hook `isMounted`:
  ```typescript
  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => {
    setIsMounted(true);
  }, []);
  if (!isMounted) return <LoadingSkeleton />;
  ```
- รับประกันว่าโค้ดจะไม่พยายามเข้าถึง `window.localStorage` ก่อน Hydration เสร็จสิ้น
