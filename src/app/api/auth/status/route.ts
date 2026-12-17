import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  isAuthConfigured,
  isAuthMisconfigured,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/auth/passcodeAuth';
import { isCloudDatabaseConfigured } from '@/lib/db/postgres';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
};

export async function GET() {
  const cookieStore = await cookies();

  const cloudEnabled = isCloudDatabaseConfigured();
  const authRequired = isAuthConfigured();
  const authMisconfigured = isAuthMisconfigured();

  let authenticated = true;
  if (authRequired) {
    if (authMisconfigured) {
      authenticated = false;
    } else {
      const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
      authenticated = verifySessionToken(token);
    }
  }

  return NextResponse.json(
    {
      cloudEnabled,
      authRequired,
      authenticated,
      ...(authMisconfigured ? { authMisconfigured: true } : {}),
    },
    {
      status: 200,
      headers: NO_STORE_HEADERS,
    }
  );
}
