import { connection, NextResponse } from 'next/server';
import { checkDbHealth, isCloudDatabaseConfigured } from '@/lib/db/postgres';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
};

export async function GET() {
  await connection();

  const cloudEnabled = isCloudDatabaseConfigured();
  if (!cloudEnabled) {
    return NextResponse.json(
      {
        status: 'ok',
        cloudEnabled: false,
        dbOk: false,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  const health = await checkDbHealth();
  return NextResponse.json(
    {
      status: 'ok',
      cloudEnabled: true,
      dbOk: health.ok,
      ...(health.latencyMs !== undefined ? { latencyMs: health.latencyMs } : {}),
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
