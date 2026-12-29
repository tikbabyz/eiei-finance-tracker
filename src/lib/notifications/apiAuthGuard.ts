import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  isAuthConfigured,
  isAuthMisconfigured,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '../auth/passcodeAuth';
import { isCloudDatabaseConfigured } from '../db/postgres';

export const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
};

export async function guardNotificationApi(options?: {
  requireDatabase?: boolean;
}): Promise<NextResponse | null> {
  const cookieStore = await cookies();
  const requireDatabase = options?.requireDatabase ?? true;

  if (requireDatabase && !isCloudDatabaseConfigured()) {
    return NextResponse.json(
      {
        error: 'ยังไม่ได้เชื่อมต่อฐานข้อมูลคลาวด์ (DATABASE_URL / POSTGRES_URL)',
        code: 'CLOUD_NOT_CONFIGURED',
      },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  if (isAuthConfigured()) {
    if (isAuthMisconfigured()) {
      return NextResponse.json(
        {
          error: 'ระบบยังไม่ได้ตั้งค่า AUTH_SECRET ใน Production',
          code: 'AUTH_MISCONFIGURED',
        },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!verifySessionToken(token)) {
      return NextResponse.json(
        {
          error: 'กรุณาเข้าสู่ระบบด้วยรหัสผ่านก่อนตั้งค่าการแจ้งเตือน',
          code: 'UNAUTHORIZED',
        },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }
  }

  return null;
}
