# คู่มือการติดตั้งและ Deploy ระบบ (Operations & Deployment Guide)
# CPK Finance — Personal Finance, Debt & Life Planner

> **สำหรับผู้เริ่มต้น (ไม่เคย Deploy เว็บมาก่อนเลย):** แนะนำให้อ่านคู่มือฉบับจับมือทำทีละขั้นตอนแบบละเอียดที่ **[DEPLOYMENT_GUIDE_BEGINNER.md](../../DEPLOYMENT_GUIDE_BEGINNER.md)** ซึ่งอธิบายตั้งแต่สมัคร GitHub, Vercel, เชื่อมฐานข้อมูล Neon/Supabase Postgres ฟรี, ตั้งรหัสผ่านล็อกแอป, ไปจนถึงการติดตั้งลงหน้าจอมือถือครับ

---

## 1. ภาพรวมสถาปัตยกรรมสำหรับ Production (Cloud-Ready + Local-First Fallback)
- **Framework**: Next.js 16 (App Router, `cacheComponents: true`) + React 19 + TypeScript
- **Database (Optional Cloud Sync)**: PostgreSQL ผ่าน `pg` (`DATABASE_URL` หรือ `POSTGRES_URL`) รองรับทั้ง **Neon Serverless Postgres** (1-click ผ่าน Vercel Storage) และ **Supabase Postgres**
  - หากไม่ได้ตั้งค่า `DATABASE_URL` / `POSTGRES_URL` ระบบจะทำงานในโหมด **Local-Only (`localStorage`)** ได้ทันทีโดยไม่ Error
  - เมื่อเชื่อมต่อ Postgres แล้ว แอปจะรัน Idempotent DDL (`ensureSchema()`) สร้างตารางทั้ง 9 ตารางให้อัตโนมัติ (`cpk_categories`, `cpk_transactions`, `cpk_budgets`, `cpk_savings_goals`, `cpk_debts`, `cpk_planner_tasks`, `cpk_recurring_transactions`, `cpk_app_settings`, `cpk_sync_meta`) สามารถดูสคีมาอ้างอิงได้ที่ `src/lib/db/schema.sql`
- **Personal Authentication**: Personal Passcode Lock (`APP_PASSCODE` + `AUTH_SECRET`) ตรวจสอบรหัสผ่านแบบ Timing-safe (`SHA-256` + `crypto.timingSafeEqual`), ออก Session Cookie แบบ `HttpOnly; SameSite=Lax; Secure` ลงนามด้วย `HMAC-SHA256` อายุ 30 วัน พร้อม Rate Limiting ป้องกัน Brute-Force (สูงสุด 5 ครั้ง / 5 นาที)
- **API Endpoints**:
  - `GET /api/health` — ตรวจสอบสถานะแอปและการเชื่อมต่อฐานข้อมูล (`SELECT 1`) โดยไม่เปิดเผยข้อมูลลับ
  - `GET /api/auth/status` — ตรวจสอบสถานะ `cloudEnabled`, `authRequired`, `authenticated`
  - `POST /api/auth/login` — ตรวจสอบ Passcode และตั้งค่า Session Cookie `cpk_session`
  - `POST /api/auth/logout` — ล้าง Session Cookie
  - `GET /api/sync` — ดึง `WorkspaceSnapshot` ล่าสุดจาก Postgres
  - `PUT /api/sync` — ตรวจสอบ Schema ด้วย Zod และบันทึก `WorkspaceSnapshot` แบบ Transactional (`BEGIN ... COMMIT`)
- **PWA Support**: Service Worker (`/sw.js`), Web App Manifest (`/manifest.json`) รองรับการติดตั้งบนหน้าจอมือถือ iOS & Android

---

## 2. Environment Variables ที่ใช้งาน

ดูตัวอย่างครบถ้วนได้ที่ `.env.example`:

| ตัวแปร | จำเป็นหรือไม่ | คำอธิบาย |
| :--- | :---: | :--- |
| `DATABASE_URL` | ทางเลือก *(จำเป็นสำหรับ Cloud Sync)* | PostgreSQL Connection String จาก Neon หรือ Supabase (รองรับ `POSTGRES_URL` อัตโนมัติสำหรับ Vercel Neon Integration) |
| `APP_PASSCODE` | ทางเลือก *(แนะนำมากใน Production)* | รหัสผ่านส่วนตัวสำหรับล็อกหน้าเว็บและ API `/api/sync` |
| `AUTH_SECRET` | จำเป็นใน Production เมื่อเปิดใช้ `APP_PASSCODE` | กุญแจสุ่มความยาวอย่างน้อย 32 bytes สำหรับเซ็น HMAC-SHA256 Session Cookie (สุ่มด้วย `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) |

---

## 3. ขั้นตอนการ Deploy ที่แนะนำ (Vercel + Neon Postgres)

### ทางเลือกที่ 1: Vercel + Neon Postgres (แนะนำที่สุด — ฟรี 100%)
1. Push โค้ดขึ้น GitHub Repository (แนะนำตั้งเป็น Private):
   ```powershell
   git branch -M main
   git remote add origin https://github.com/<YOUR_USERNAME>/<REPO_NAME>.git
   git push -u origin main
   ```
2. ล็อกอินที่ [vercel.com](https://vercel.com) ด้วย GitHub → กด **Add New... → Project** → เลือก Repository → กด **Deploy**
3. ในหน้าโปรเจกต์ Vercel ไปที่แท็บ **Storage** → **Create Database** → เลือก **Neon (Serverless Postgres)** → เลือก Region **Singapore (`sin1`)** แผน **Free** → กด **Create & Connect** *(Vercel จะสร้างและผูก `DATABASE_URL` / `POSTGRES_URL` ให้อัตโนมัติ)*
4. ไปที่ **Settings → Environment Variables** และเพิ่ม:
   - `APP_PASSCODE`: รหัสผ่านส่วนตัวของคุณ
   - `AUTH_SECRET`: สตริงสุ่ม 64 ตัวอักษร hex
5. ไปที่แท็บ **Deployments** → กดจุดสามจุด **`...`** ที่ Deployment ล่าสุด → กด **Redeploy**
6. ตรวจสอบสถานะที่ `https://<YOUR_APP>.vercel.app/api/health` ต้องได้ `"cloudEnabled": true, "dbOk": true`

### ทางเลือกที่ 2: Vercel + Supabase Postgres (ฟรี 100%)
1. สร้างโปรเจกต์ใหม่บน [supabase.com](https://supabase.com) เลือก Region **Southeast Asia (Singapore)**
2. คัดลอก Connection String (URI) จากเมนู **Connect → Transaction pooler / Session pooler** แล้วใส่รหัสผ่าน DB จริงแทน `[YOUR-PASSWORD]`
3. นำไปเพิ่มใน Vercel **Settings → Environment Variables** ชื่อ `DATABASE_URL` พร้อมกับ `APP_PASSCODE` และ `AUTH_SECRET` แล้วกด **Redeploy**

### ทางเลือกที่ 3: Docker Container (Self-Hosted บน VPS / Cloud Server)
```dockerfile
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

รันพร้อม Environment Variables:
```bash
docker build -t cpk-finance-tracker .
docker run -p 3000:3000 \
  -e DATABASE_URL="postgresql://..." \
  -e APP_PASSCODE="your-passcode" \
  -e AUTH_SECRET="your-64-hex-secret" \
  cpk-finance-tracker
```

---

## 4. การติดตั้งแอปบนมือถือ (PWA Installation)
- **iPhone / iPad (Safari)**: เปิดลิงก์เว็บ → แตะปุ่ม **Share** → เลือก **Add to Home Screen (เพิ่มไปยังหน้าจอโฮม)** → แตะ **Add**
- **Android (Chrome)**: เปิดลิงก์เว็บ → แตะปุ่ม **ติดตั้งแอป** หรือเมนู **`⋮`** → **Install app (ติดตั้งแอป)**

---

## 5. Production Readiness Checklist
- [x] รองรับ Next.js 16 Dynamic Route Handlers (`await cookies()`, `await connection()`) ภายใต้ `cacheComponents: true`
- [x] Schema Validation ด้วย Zod (`WorkspaceSnapshotSchema`) ก่อนเขียนลงฐานข้อมูลทุกครั้ง
- [x] Transactional Sync (`BEGIN ... COMMIT` + `ROLLBACK`) ป้องกันข้อมูลขาดช่วงกลางทาง
- [x] Personal Passcode Lock พร้อม Timing-Safe Comparison, HMAC-SHA256 `HttpOnly` Cookie และ Rate Limiting
- [x] Health Endpoint (`/api/health`) ปลอดภัย ไม่เปิดเผย Connection String หรือ Env Secrets
- [x] คู่มือติดตั้งฉบับมือใหม่ภาษาไทยครบทุกขั้นตอนที่ [DEPLOYMENT_GUIDE_BEGINNER.md](../../DEPLOYMENT_GUIDE_BEGINNER.md)
