import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  AuthConfigError,
  LOGIN_MAX_ATTEMPTS,
  LOGIN_WINDOW_MS,
  SESSION_TTL_SECONDS,
  checkLoginRateLimit,
  clearLoginRateLimit,
  createSessionToken,
  extractClientIp,
  getAuthSecret,
  getSessionCookieOptions,
  isAuthConfigured,
  isAuthMisconfigured,
  recordFailedLogin,
  resetRateLimitStore,
  verifyPasscode,
  verifySessionToken,
} from '../../src/lib/auth/passcodeAuth';

describe('passcodeAuth', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetRateLimitStore();
    process.env = { ...originalEnv };
    delete process.env.APP_PASSCODE;
    delete process.env.AUTH_SECRET;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    resetRateLimitStore();
  });

  it('verifyPasscode performs exact timing-safe comparison and rejects empty/wrong values', () => {
    expect(verifyPasscode('my-secret-pin-2026', 'my-secret-pin-2026')).toBe(true);
    expect(verifyPasscode('รหัสผ่านไทย123', 'รหัสผ่านไทย123')).toBe(true);
    expect(verifyPasscode('my-secret-pin-2025', 'my-secret-pin-2026')).toBe(false);
    expect(verifyPasscode('', 'my-secret-pin-2026')).toBe(false);
    expect(verifyPasscode('anything', '')).toBe(false);
  });

  it('createSessionToken and verifySessionToken enforce HMAC signature and TTL expiration', () => {
    const secret = 'test-signing-secret-32-chars-minimum';
    const nowMs = 1_760_000_000_000;
    const token = createSessionToken(secret, nowMs);

    expect(verifySessionToken(token, secret, nowMs)).toBe(true);
    expect(verifySessionToken(token, secret, nowMs + (SESSION_TTL_SECONDS - 10) * 1000)).toBe(true);

    // Expired token rejected
    expect(verifySessionToken(token, secret, nowMs + (SESSION_TTL_SECONDS + 1) * 1000)).toBe(false);

    // Wrong secret rejected
    expect(verifySessionToken(token, 'wrong-secret', nowMs)).toBe(false);

    // Tampered payload rejected
    const [payloadB64, sig] = token.split('.');
    const tamperedPayload = Buffer.from(
      JSON.stringify({ v: 1, iat: Math.floor(nowMs / 1000), exp: Math.floor(nowMs / 1000) + 99999999 }),
      'utf8'
    ).toString('base64url');
    expect(verifySessionToken(`${tamperedPayload}.${sig}`, secret, nowMs)).toBe(false);

    // Tampered signature rejected
    expect(verifySessionToken(`${payloadB64}.invalid-sig`, secret, nowMs)).toBe(false);

    // Malformed tokens rejected
    expect(verifySessionToken(undefined, secret, nowMs)).toBe(false);
    expect(verifySessionToken('not-a-valid-token', secret, nowMs)).toBe(false);
  });

  it('enforces login rate limiting (5 attempts / 5 min window) and resets cleanly', () => {
    const ip = '203.0.113.42';
    const startMs = 1_760_000_000_000;

    expect(checkLoginRateLimit(ip, startMs)).toEqual({
      allowed: true,
      retryAfterSeconds: 0,
      remainingAttempts: LOGIN_MAX_ATTEMPTS,
    });

    for (let i = 1; i < LOGIN_MAX_ATTEMPTS; i++) {
      const res = recordFailedLogin(ip, startMs + i * 1000);
      expect(res.allowed).toBe(true);
      expect(res.remainingAttempts).toBe(LOGIN_MAX_ATTEMPTS - i);
    }

    // 5th failure locks the client out
    const locked = recordFailedLogin(ip, startMs + 5000);
    expect(locked.allowed).toBe(false);
    expect(locked.remainingAttempts).toBe(0);
    expect(locked.retryAfterSeconds).toBeGreaterThan(0);

    // After the 5-minute window elapses, access is restored
    const afterWindow = checkLoginRateLimit(ip, startMs + LOGIN_WINDOW_MS + 1000);
    expect(afterWindow.allowed).toBe(true);
    expect(afterWindow.remainingAttempts).toBe(LOGIN_MAX_ATTEMPTS);

    // Clearing rate limit immediately restores access
    recordFailedLogin(ip, startMs);
    clearLoginRateLimit(ip);
    expect(checkLoginRateLimit(ip, startMs).remainingAttempts).toBe(LOGIN_MAX_ATTEMPTS);
  });

  it('enforces AUTH_SECRET configuration in production when APP_PASSCODE is set', () => {
    process.env.APP_PASSCODE = '123456';
    expect(isAuthConfigured()).toBe(true);

    // Non-production gets deterministic fallback secret
    (process.env as Record<string, string | undefined>).NODE_ENV = 'test';
    expect(isAuthMisconfigured()).toBe(false);
    expect(getAuthSecret().length).toBeGreaterThan(0);

    // Production without AUTH_SECRET is flagged misconfigured and throws AuthConfigError
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    expect(isAuthMisconfigured()).toBe(true);
    expect(() => getAuthSecret()).toThrow(AuthConfigError);

    // Production with AUTH_SECRET works cleanly
    process.env.AUTH_SECRET = 'prod-strong-random-secret';
    expect(isAuthMisconfigured()).toBe(false);
    expect(getAuthSecret()).toBe('prod-strong-random-secret');
  });

  it('extractClientIp and getSessionCookieOptions return expected security defaults', () => {
    const h1 = new Headers({ 'x-forwarded-for': '198.51.100.7, 10.0.0.1' });
    expect(extractClientIp(h1)).toBe('198.51.100.7');

    const h2 = new Headers({ 'x-real-ip': '192.0.2.15' });
    expect(extractClientIp(h2)).toBe('192.0.2.15');

    const h3 = new Headers();
    expect(extractClientIp(h3)).toBe('local');

    const cookieOpts = getSessionCookieOptions();
    expect(cookieOpts.httpOnly).toBe(true);
    expect(cookieOpts.sameSite).toBe('lax');
    expect(cookieOpts.path).toBe('/');
    expect(cookieOpts.maxAge).toBe(SESSION_TTL_SECONDS);
  });
});
