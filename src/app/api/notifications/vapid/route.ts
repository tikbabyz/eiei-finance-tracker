import { NextResponse } from 'next/server';
import { guardNotificationApi, NO_STORE_HEADERS } from '@/lib/notifications/apiAuthGuard';
import { getVapidConfig } from '@/lib/notifications/webPushServer';

export async function GET() {
  const denied = await guardNotificationApi({ requireDatabase: false });
  if (denied) return denied;

  const config = getVapidConfig();
  return NextResponse.json(
    {
      configured: config !== null,
      publicKey: config?.publicKey ?? null,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
