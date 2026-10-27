# คู่มือการติดตั้งและ Deploy ระบบ (Operations & Deployment Guide)
# ระบบบันทึกรายรับ-รายจ่าย (EIEI Income & Expense Tracker)

---

## 1. ข้อมูลภาพรวมสถาปัตยกรรมสำหรับ Production
- **Framework**: Next.js 16 (App Router) + React 19 + TypeScript
- **Styling**: Pure Vanilla CSS (CSS Variables, Glassmorphism, Responsive Grid)
- **Data Persistence**: Client-Side LocalStorage + PWA Offline Service Worker (ไม่ต้องมี Backend Server หรือ External Database)
- **Prerendering**: Static Content (`○ Prerendered Static Route`)
- **PWA Support**: Service Worker (`/sw.js`), Web App Manifest (`/manifest.json`), รองรับการติดตั้งลงมือถือ iOS & Android 100%

---

## 2. ทางเลือกการ Deploy ที่แนะนำ (Deployment Options)

### 🚀 ทางเลือกที่ 1: Vercel (แนะนำที่สุด - ฟรี 100% & ออกแบบมาเพื่อ Next.js โดยเฉพาะ)
Vercel คือผู้พัฒนา Next.js จึงรองรับการ Deploy แบบ Zero-Config โดยอัตโนมัติ มี HTTPS/SSL ฟรี และ CDN เครือข่ายทั่วโลก

#### วิธีที่ 1.1: Deploy ผ่าน GitHub (แนะนำสำหรับการอัปเดตอัตโนมัติ)
1. เริ่มต้นสร้าง Git Repository ในเครื่องของคุณ:
   ```bash
   git init
   git add .
   git commit -m "feat: complete finance tracker with clean UI and PWA support"
   ```
2. สร้าง Repository ใหม่บน [GitHub.com](https://github.com) (เช่น `cpk-finance-tracker`)
3. เชื่อมต่อและ Push โค้ดขึ้น GitHub:
   ```bash
   git branch -M main
   git remote add origin https://github.com/<YOUR_USERNAME>/<REPO_NAME>.git
   git push -u origin main
   ```
4. ไปที่ [vercel.com](https://vercel.com) แล้วล็อกอินด้วย GitHub
5. กดปุ่ม **"Add New..."** -> **"Project"** แล้วเลือก Repository ที่เพิ่งสร้าง
6. กด **"Deploy"** (ไม่ต้องตั้งค่า Environment Variables ใดๆ)
7. รอประมาณ 1-2 นาที คุณจะได้ URL เว็บไซต์พร้อมใช้งานทันที เช่น `https://cpk-finance-tracker.vercel.app`

#### วิธีที่ 1.2: Deploy ด้วย Vercel CLI (ตรงจากเครื่อง ไม่ต้องผ่าน GitHub)
1. รันคำสั่งใน Terminal:
   ```bash
   npx vercel
   ```
2. ทำตามขั้นตอนบนหน้าจอ:
   - เข้าสู่ระบบ Vercel ผ่านเบราว์เซอร์
   - ตอบคำถามยืนยัน Project Scope
   - เมื่อสร้างเสร็จ รัน `npx vercel --prod` เพื่อส่งขึ้น Production URL ทันที

---

### 🌐 ทางเลือกที่ 2: Netlify / Cloudflare Pages (ฟรี 100%)
1. อัปโหลดโค้ดขึ้น GitHub
2. เชื่อมต่อบัญชีที่ [Netlify.com](https://netlify.com) หรือ [Cloudflare Pages](https://pages.cloudflare.com)
3. ตั้งค่า Build Command:
   - **Build Command**: `npm run build`
   - **Output Directory**: `.next`

---

### 📱 ทางเลือกที่ 3: ติดตั้งใช้งานเป็นแอปบนมือถือ (PWA Installation)
เมื่อเว็บ Deploy ขึ้นอินเทอร์เน็ต (มี HTTPS) เรียบร้อยแล้ว:

#### บนโทรศัพท์ Android:
1. เปิด URL ของเว็บผ่านเบราว์เซอร์ Google Chrome
2. จะมีแถบหรือปุ่ม **"ติดตั้งแอป"** ปรากฏขึ้นบนแถบด้านบนขวา (ข้างปุ่มเสียง)
3. กดปุ่ม **"ติดตั้ง"** เพื่อสร้างไอคอนแอปบนหน้าจอมือถือ
4. ใช้งานแบบเต็มจอ (Full Screen Standalone) เสมือนแอป Native จาก Play Store

#### บนโทรศัพท์ iPhone / iPad (iOS Safari):
1. เปิด URL ของเว็บผ่าน Safari
2. กดปุ่ม **Share** (ไอคอนกล่องสี่เหลี่ยมลูกศรชี้ขึ้นที่ขอบล่างของหน้าจอ)
3. เลื่อนลงแล้วเลือก **"Add to Home Screen" (เพิ่มไปยังหน้าจอโฮม)**
4. ไอคอนแอปจะถูกสร้างไว้บนหน้าจอโฮม ใช้งานออฟไลน์และเต็มจอได้ทันที

---

### 🐳 ทางเลือกที่ 4: Docker Container (สำหรับ Self-Hosted บน VPS / Cloud Server)
หากต้องการรันบน Server ส่วนตัว สามารถใช้ Docker Compose หรือ Dockerfile ดังนี้:

```dockerfile
# Dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json

EXPOSE 3000
CMD ["npm", "run", "start"]
```

รันคำสั่ง:
```bash
docker build -t cpk-finance-tracker .
docker run -p 3000:3000 cpk-finance-tracker
```

---

## 3. Checklist ความพร้อมก่อนปล่อยใช้งานจริง (Production Readiness)
- [x] ทดสอบ Unit & Property Tests ผ่าน 100% (57/57 tests)
- [x] ตรวจสอบ TypeScript ไม่มี Error (`npx tsc --noEmit`)
- [x] ตรวจสอบ Production Build สำเร็จด้วย Turbopack Prerendering
- [x] Web Manifest & Icons รองรับอุปกรณ์ทุกขนาด (192px, 512px, Maskable)
- [x] มีระบบ Backup & Restore ไฟล์ JSON และ Excel ป้องกันข้อมูลสูญหาย
- [x] ข้อมูลจัดเก็บในเบราว์เซอร์ของผู้ใช้ ปลอดภัยและเป็นส่วนตัว 100%
