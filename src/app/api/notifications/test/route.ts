import { NextResponse } from 'next/server';
import { z } from 'zod';
import { readWorkspaceFromDb } from '@/lib/db/postgres';
import { guardNotificationApi, NO_STORE_HEADERS } from '@/lib/notifications/apiAuthGuard';
import { isWebPushConfigured, sendPushToAllDevices } from '@/lib/notifications/webPushServer';

const TestPushBodySchema = z
  .object({
    endpoint: z.string().url().max(2048).optional(),
    hideAmountsOnLockScreen: z.boolean().optional(),
    locale: z.enum(['th', 'en']).optional(),
  })
  .optional();

export async function POST(request: Request) {
  const denied = await guardNotificationApi();
  if (denied) return denied;

  if (!isWebPushConfigured()) {
    return NextResponse.json(
      {
        error: 'ยังไม่ได้ตั้งค่า VAPID Keys บนเซิร์ฟเวอร์',
        code: 'VAPID_NOT_CONFIGURED',
      },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  let bodyInput: z.infer<typeof TestPushBodySchema> = undefined;
  try {
    const raw = await request.json();
    const parsed = TestPushBodySchema.safeParse(raw);
    if (parsed.success) bodyInput = parsed.data;
  } catch {
    // Allow empty POST body
  }

  try {
    const workspace = await readWorkspaceFromDb().catch(() => null);
    const settings = workspace?.data?.notificationSettings;
    const hideAmounts =
      bodyInput?.hideAmountsOnLockScreen ?? settings?.hideAmountsOnLockScreen ?? false;
    const isEn = (bodyInput?.locale ?? workspace?.data?.locale ?? 'th') === 'en';

    const result = await sendPushToAllDevices(
      {
        title: isEn ? 'TT Finance · Notification Ready!' : 'TT Finance · แจ้งเตือนพร้อมใช้งานแล้ว!',
        body: hideAmounts
          ? isEn
            ? 'Privacy mode is active — amounts stay hidden on your Lock Screen.'
            : 'เปิดโหมดซ่อนยอดเงินอยู่ — ข้อความบนหน้าจอล็อกจะไม่แสดงตัวเลขครับ'
          : isEn
            ? 'Test alert: Bill reminders, daily planner & budget ceilings are active.'
            : 'ทดสอบสำเร็จ! ระบบจะช่วยเตือนบิล หนี้สิน แผนวันนี้ และเพดานงบให้อัตโนมัติ',
        url: '/?tab=dashboard',
        tag: `tt-test-${Date.now()}`,
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
      },
      bodyInput?.endpoint
    );

    return NextResponse.json({ ok: true, ...result }, { status: 200, headers: NO_STORE_HEADERS });
  } catch (err) {
    console.error(
      '[POST /api/notifications/test] Failed:',
      err instanceof Error ? err.message : 'Unknown error'
    );
    return NextResponse.json(
      { error: 'ไม่สามารถส่งแจ้งเตือนทดสอบได้ในขณะนี้' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
