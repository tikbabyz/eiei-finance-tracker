import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  claimNotificationDeliveryInDb,
  readWorkspaceFromDb,
  releaseNotificationDeliveryInDb,
} from '@/lib/db/postgres';
import { guardNotificationApi, NO_STORE_HEADERS } from '@/lib/notifications/apiAuthGuard';
import { isWebPushConfigured, sendPushToAllDevices } from '@/lib/notifications/webPushServer';

const BudgetAlertBodySchema = z.object({
  categoryId: z.string().min(1).max(128),
  categoryName: z.string().min(1).max(100),
  month: z.string().regex(/^\d{4}-\d{2}$/),
  threshold: z.union([z.literal(75), z.literal(100)]),
  spent: z.number().finite().nonnegative(),
  limit: z.number().finite().positive(),
  percentage: z.number().finite().nonnegative(),
  dedupeKey: z.string().min(1).max(200),
});

export async function POST(request: Request) {
  const denied = await guardNotificationApi();
  if (denied) return denied;

  if (!isWebPushConfigured()) {
    return NextResponse.json({ ok: false, skipped: 'vapid_not_configured' }, { status: 200, headers: NO_STORE_HEADERS });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const parsed = BudgetAlertBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid alert payload' }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const alert = parsed.data;

  try {
    const workspace = await readWorkspaceFromDb().catch(() => null);
    const settings = workspace?.data?.notificationSettings;
    if (settings && (!settings.enabled || !settings.budgetAlerts)) {
      return NextResponse.json({ ok: true, skipped: 'disabled' }, { status: 200, headers: NO_STORE_HEADERS });
    }

    const claimed = await claimNotificationDeliveryInDb(alert.dedupeKey, undefined, 'web_push');
    if (!claimed) {
      return NextResponse.json({ ok: true, skipped: 'already_sent' }, { status: 200, headers: NO_STORE_HEADERS });
    }

    const isEn = workspace?.data?.locale === 'en';
    const hideAmounts = settings?.hideAmountsOnLockScreen ?? false;
    const isOver = alert.threshold === 100;

    const title = isOver
      ? isEn
        ? `TT Finance · Over Budget: ${alert.categoryName} (${alert.percentage}%)`
        : `TT Finance · เกินงบหมวด ${alert.categoryName} (${alert.percentage}%)`
      : isEn
        ? `TT Finance · Budget Alert: ${alert.categoryName} (${alert.percentage}%)`
        : `TT Finance · งบหมวด ${alert.categoryName} แตะ ${alert.percentage}% แล้ว`;

    const body = hideAmounts
      ? isEn
        ? `${alert.categoryName} reached ${alert.percentage}% of your monthly limit.`
        : `หมวด ${alert.categoryName} ใช้ไปถึง ${alert.percentage}% ของเพดานงบเดือนนี้แล้ว`
      : isEn
        ? `Spent ฿${Math.round(alert.spent).toLocaleString('en-US')} / ฿${Math.round(alert.limit).toLocaleString('en-US')}`
        : `ใช้ไปแล้ว ฿${Math.round(alert.spent).toLocaleString('th-TH')} / เพดาน ฿${Math.round(alert.limit).toLocaleString('th-TH')}`;

    try {
      const result = await sendPushToAllDevices({
        title,
        body,
        url: '/?tab=dashboard',
        tag: alert.dedupeKey,
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
      });
      return NextResponse.json({ ok: true, ...result }, { status: 200, headers: NO_STORE_HEADERS });
    } catch (sendErr) {
      await releaseNotificationDeliveryInDb(alert.dedupeKey).catch(() => undefined);
      throw sendErr;
    }
  } catch (err) {
    console.error(
      '[POST /api/notifications/budget-alert] Failed:',
      err instanceof Error ? err.message : 'Unknown error'
    );
    return NextResponse.json({ error: 'Failed to send budget alert' }, { status: 500, headers: NO_STORE_HEADERS });
  }
}
