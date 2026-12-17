import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  isAuthConfigured,
  isAuthMisconfigured,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/auth/passcodeAuth';
import {
  isCloudDatabaseConfigured,
  readWorkspaceFromDb,
  writeWorkspaceToDb,
} from '@/lib/db/postgres';
import { WorkspaceSnapshotSchema } from '@/lib/db/syncSchema';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
};

async function guardCloudAndAuth(): Promise<NextResponse | null> {
  const cookieStore = await cookies();

  if (!isCloudDatabaseConfigured()) {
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
          error: 'ระบบยังไม่ได้ตั้งค่า AUTH_SECRET ใน Production กรุณาตั้งค่าแล้ว Redeploy',
          code: 'AUTH_MISCONFIGURED',
        },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!verifySessionToken(token)) {
      return NextResponse.json(
        {
          error: 'กรุณาเข้าสู่ระบบด้วยรหัสผ่านก่อนซิงก์ข้อมูล',
          code: 'UNAUTHORIZED',
        },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }
  }

  return null;
}

export async function GET() {
  const denied = await guardCloudAndAuth();
  if (denied) return denied;

  try {
    const result = await readWorkspaceFromDb();
    return NextResponse.json(
      {
        revision: result.revision,
        updatedAt: result.updatedAt,
        data: result.data,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('[GET /api/sync] Failed to read workspace:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json(
      {
        error: 'ไม่สามารถโหลดข้อมูลจากฐานข้อมูลคลาวด์ได้ในขณะนี้',
        code: 'DB_READ_ERROR',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PUT(request: Request) {
  const denied = await guardCloudAndAuth();
  if (denied) return denied;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: 'รูปแบบข้อมูล JSON ไม่ถูกต้อง',
        code: 'INVALID_JSON',
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const parsed = WorkspaceSnapshotSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'ข้อมูล Workspace ไม่ถูกต้องตามโครงสร้างที่กำหนด',
        code: 'VALIDATION_ERROR',
        details: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const result = await writeWorkspaceToDb(parsed.data);
    return NextResponse.json(
      {
        revision: result.revision,
        updatedAt: result.updatedAt,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('[PUT /api/sync] Failed to write workspace:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json(
      {
        error: 'ไม่สามารถบันทึกข้อมูลขึ้นฐานข้อมูลคลาวด์ได้ในขณะนี้',
        code: 'DB_WRITE_ERROR',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
