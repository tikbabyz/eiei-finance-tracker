import { cookies, headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  createSessionToken,
  extractClientIp,
  getSessionCookieOptions,
  isAuthConfigured,
  isAuthMisconfigured,
  recordFailedLogin,
  SESSION_COOKIE_NAME,
  verifyPasscode,
} from '@/lib/auth/passcodeAuth';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
};

const LoginBodySchema = z.object({
  passcode: z.string().min(1, 'กรุณากรอกรหัสผ่าน'),
});

export async function POST(request: Request) {
  const headersList = await headers();
  const cookieStore = await cookies();

  if (!isAuthConfigured()) {
    return NextResponse.json(
      { ok: true, authRequired: false },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  if (isAuthMisconfigured()) {
    return NextResponse.json(
      {
        error: 'ระบบยังไม่ได้ตั้งค่า AUTH_SECRET ใน Production กรุณาตั้งค่าแล้ว Redeploy',
        code: 'AUTH_MISCONFIGURED',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  const clientIp = extractClientIp(headersList);
  const rateCheck = checkLoginRateLimit(clientIp);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        error: 'กรอกรหัสผ่านผิดหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง',
        retryAfterSeconds: rateCheck.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          'Retry-After': String(rateCheck.retryAfterSeconds),
        },
      }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'รูปแบบข้อมูลที่ส่งมาไม่ถูกต้อง' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const parsed = LoginBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'กรุณากรอกรหัสผ่าน' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (!verifyPasscode(parsed.data.passcode)) {
    const failedState = recordFailedLogin(clientIp);
    return NextResponse.json(
      {
        error: 'รหัสผ่านไม่ถูกต้อง',
        remainingAttempts: failedState.remainingAttempts,
        ...(failedState.allowed ? {} : { retryAfterSeconds: failedState.retryAfterSeconds }),
      },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  clearLoginRateLimit(clientIp);
  const token = createSessionToken();
  cookieStore.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());

  return NextResponse.json(
    { ok: true },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
