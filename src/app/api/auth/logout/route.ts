import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getSessionCookieOptions, SESSION_COOKIE_NAME } from '@/lib/auth/passcodeAuth';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
};

export async function POST() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, '', {
    ...getSessionCookieOptions(),
    maxAge: 0,
  });

  return NextResponse.json(
    { ok: true },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
