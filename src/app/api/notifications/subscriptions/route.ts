import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  deletePushSubscriptionFromDb,
  listPushSubscriptionsFromDb,
  upsertPushSubscriptionInDb,
} from '@/lib/db/postgres';
import { guardNotificationApi, NO_STORE_HEADERS } from '@/lib/notifications/apiAuthGuard';
import { PushSubscriptionInputSchema } from '@/types/notification';

function inferDeviceName(userAgent: string): string {
  const ua = userAgent.toLowerCase();
  if (ua.includes('ipad')) return 'iPad';
  if (ua.includes('iphone')) return 'iPhone';
  if (ua.includes('android')) return 'Android Phone';
  if (ua.includes('mac os') || ua.includes('macintosh')) return 'Mac';
  if (ua.includes('windows')) return 'Windows PC';
  return 'My Device';
}

const DeleteBodySchema = z
  .object({
    id: z.string().min(1).max(128).optional(),
    endpoint: z.string().url().max(2048).optional(),
  })
  .refine((v) => Boolean(v.id || v.endpoint), {
    message: 'Either id or endpoint is required',
  });

export async function GET() {
  const denied = await guardNotificationApi();
  if (denied) return denied;

  try {
    const subs = await listPushSubscriptionsFromDb();
    return NextResponse.json(
      {
        devices: subs.map((s) => ({
          id: s.id,
          endpoint: s.endpoint,
          deviceName: s.deviceName,
          userAgent: s.userAgent,
          createdAt: s.createdAt,
          lastUsedAt: s.lastUsedAt,
        })),
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error(
      '[GET /api/notifications/subscriptions] Failed:',
      err instanceof Error ? err.message : 'Unknown error'
    );
    return NextResponse.json(
      { error: 'ไม่สามารถโหลดรายการอุปกรณ์ที่เปิดแจ้งเตือนได้' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(request: Request) {
  const denied = await guardNotificationApi();
  if (denied) return denied;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'รูปแบบข้อมูล JSON ไม่ถูกต้อง' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const parsed = PushSubscriptionInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'ข้อมูล Push Subscription ไม่ถูกต้อง' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const userAgent = (request.headers.get('user-agent') || '').slice(0, 300);
  const deviceName = parsed.data.deviceName || inferDeviceName(userAgent);

  try {
    const saved = await upsertPushSubscriptionInDb({
      id: randomUUID(),
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
      deviceName,
      userAgent,
    });

    return NextResponse.json(
      {
        ok: true,
        device: {
          id: saved.id,
          endpoint: saved.endpoint,
          deviceName: saved.deviceName,
          userAgent: saved.userAgent,
          createdAt: saved.createdAt,
          lastUsedAt: saved.lastUsedAt,
        },
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error(
      '[POST /api/notifications/subscriptions] Failed:',
      err instanceof Error ? err.message : 'Unknown error'
    );
    return NextResponse.json(
      { error: 'ไม่สามารถบันทึกการสมัครแจ้งเตือนได้' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(request: Request) {
  const denied = await guardNotificationApi();
  if (denied) return denied;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'รูปแบบข้อมูล JSON ไม่ถูกต้อง' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const parsed = DeleteBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'กรุณาระบุอุปกรณ์ที่ต้องการยกเลิก' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const deleted = await deletePushSubscriptionFromDb(parsed.data);
    return NextResponse.json({ ok: true, deleted }, { status: 200, headers: NO_STORE_HEADERS });
  } catch (err) {
    console.error(
      '[DELETE /api/notifications/subscriptions] Failed:',
      err instanceof Error ? err.message : 'Unknown error'
    );
    return NextResponse.json(
      { error: 'ไม่สามารถลบอุปกรณ์ออกได้' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
